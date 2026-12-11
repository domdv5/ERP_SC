import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DocumentStatus, DocumentType } from '@/common/enums';
import { matchContract, type JwtPayload } from '@/common/types';
import type {
  AvailableCustomerCreditsResponse,
  CreditLimitSummary,
  DocumentDetail,
  DocumentListResponse,
  PendingOfficialPurchasesResponse,
} from '@/contracts';
import { PrismaService } from '@/prisma/prisma.service';
import { buildDateColumnRange } from '@/common/utils/date-range.util';
import {
  FindAllDocumentsDto,
  FindPendingOfficialPurchasesDto,
} from './dto/index';
import { getCreditLimitSummary } from './helpers/credit.helpers';
import { withPvStatus } from './helpers/pv-status.helper';
import {
  assertCanViewDocument,
  findVisibleDocumentTypes,
} from './helpers/document-visibility.helpers';
import { ACTIVE_CUSTOMER_PAYMENT_LINK } from './helpers/customer-payment-links.helpers';

export const DETAIL_INCLUDE = {
  documentItems: {
    include: {
      product: {
        select: {
          id: true,
          code: true,
          description: true,
          avgCost: true,
          unitOfMeasure: true,
        },
      },
    },
  },
  // Traemos las marcas del proveedor para que, al editar una compra o devolución,
  // el buscador y el escaneo de productos ya funcionen (sin esto quedan bloqueados).
  thirdParty: {
    select: {
      id: true,
      name: true,
      supplier: {
        select: {
          discountNotes: true,
          brands: {
            where: { active: true },
            select: { id: true, name: true },
          },
        },
      },
    },
  },
  payments: {
    select: { method: true, amount: true },
    orderBy: { createdAt: 'asc' },
  },
  seller: { select: { id: true, name: true } },
  receiver: { select: { id: true, name: true } },
  customerBranch: {
    select: {
      id: true,
      name: true,
      address: true,
      city: { select: { name: true, department: { select: { name: true } } } },
    },
  },
  user: { select: { id: true, name: true } },
  confirmedBy: { select: { id: true, name: true } },
  voidedBy: { select: { id: true, name: true } },
  updatedBy: { select: { id: true, name: true } },
  convertedBy: { select: { id: true, name: true } },
  warehouse: { select: { id: true, name: true } },
  destWarehouse: { select: { id: true, name: true } },
  destBin: { include: { zone: { select: { name: true } } } },
  sourceDocument: { select: { id: true, type: true, number: true } },
  derivedDocuments: {
    select: { id: true, type: true, number: true, status: true },
  },
  // Solo en el detalle: los saldos a favor que originó una DVV...
  customerCredits: {
    include: {
      applications: {
        where: ACTIVE_CUSTOMER_PAYMENT_LINK,
        select: {
          id: true,
          amount: true,
          saleDocumentId: true,
          saleDocument: { select: { type: true } },
          appliedAt: true,
        },
      },
    },
  },
  // ...y, para POS/COT, los saldos a favor que la venta aplicó (con la DVV origen).
  appliedCustomerCredits: {
    include: {
      customerCredit: {
        select: {
          id: true,
          sourceDocument: { select: { id: true, type: true, number: true } },
        },
      },
    },
  },
} satisfies Prisma.DocumentInclude;

// Recortado para el PDF: no trae avgCost a propósito, mezclarlo con el costo real de cada línea daría cifras mal.
const PRINT_INCLUDE = {
  documentItems: {
    include: {
      product: {
        select: {
          id: true,
          code: true,
          description: true,
          unitOfMeasure: true,
        },
      },
    },
  },
  thirdParty: {
    select: {
      id: true,
      name: true,
      documentType: true,
      documentNumber: true,
      address: true,
      phone: true,
      city: { select: { name: true, department: { select: { name: true } } } },
    },
  },
  user: { select: { id: true, name: true } },
  payments: {
    select: { method: true, amount: true },
    orderBy: { createdAt: 'asc' },
  },
  seller: { select: { id: true, name: true } },
  receiver: { select: { id: true, name: true } },
  customerBranch: {
    select: {
      id: true,
      name: true,
      address: true,
      city: { select: { name: true, department: { select: { name: true } } } },
    },
  },
} satisfies Prisma.DocumentInclude;

const ID_AND_NAME = { select: { id: true, name: true } } as const;

const LIST_INCLUDE = {
  thirdParty: ID_AND_NAME,
  user: ID_AND_NAME,
  updatedBy: ID_AND_NAME,
  confirmedBy: ID_AND_NAME,
  voidedBy: ID_AND_NAME,
  warehouse: ID_AND_NAME,
  destWarehouse: ID_AND_NAME,
  derivedDocuments: {
    select: { id: true, type: true, number: true, status: true },
  },
  _count: { select: { documentItems: true } },
} satisfies Prisma.DocumentInclude;

const PENDING_PURCHASE_SELECT = {
  id: true,
  number: true,
  date: true,
  supplierInvoiceNumber: true,
  total: true,
  thirdParty: ID_AND_NAME,
  documentItems: {
    select: {
      productId: true,
      quantity: true,
      unitCost: true,
      product: { select: { id: true, code: true, description: true } },
    },
  },
} satisfies Prisma.DocumentSelect;

const AVAILABLE_CREDIT_SELECT = {
  id: true,
  amount: true,
  balance: true,
  status: true,
  createdAt: true,
  sourceDocument: {
    select: { id: true, type: true, number: true, date: true },
  },
} satisfies Prisma.CustomerCreditSelect;

// `types` (lista separada por comas) manda sobre `type`.
function getRequestedTypes(
  type?: DocumentType,
  types?: string,
): DocumentType[] | undefined {
  const typeList = types?.split(',').filter(Boolean) as
    DocumentType[] | undefined;
  if (typeList?.length) return typeList;
  if (type) return [type];
  return undefined;
}

function buildDocumentDateFilter(
  dateFrom?: string,
  dateTo?: string,
): Prisma.DocumentWhereInput {
  if (!dateFrom && !dateTo) return {};
  const date: Prisma.DateTimeFilter = {};
  if (dateFrom) date.gte = new Date(dateFrom);
  if (dateTo) date.lte = new Date(dateTo);
  return { date };
}

function assertDocumentIsConfirmed(document: { status: DocumentStatus }) {
  if (document.status !== DocumentStatus.confirmed) {
    throw new BadRequestException(
      'Solo se pueden imprimir documentos confirmados',
    );
  }
}

// Si lo que arma el service deja de cumplir el contrato, el backend no compila.
const matchListContract = matchContract<DocumentListResponse>();
const matchDetailContract = matchContract<DocumentDetail>();
const matchPendingContract = matchContract<PendingOfficialPurchasesResponse>();
const matchCreditLimitContract = matchContract<CreditLimitSummary>();
const matchAvailableCreditsContract =
  matchContract<AvailableCustomerCreditsResponse>();

export type DocumentForPrint = Prisma.DocumentGetPayload<{
  include: typeof PRINT_INCLUDE;
}>;

@Injectable()
export class DocumentsQueryService {
  constructor(private readonly prisma: PrismaService) {}

  async findDocuments(
    findAllDocumentsDto: FindAllDocumentsDto,
    user: JwtPayload,
  ) {
    const { page = 1, limit = 20 } = findAllDocumentsDto;
    const where = this.buildDocumentListFilter(findAllDocumentsDto, user);

    const [items, total, draftCount, confirmedCount] =
      await this.prisma.$transaction([
        this.prisma.document.findMany({
          where,
          include: LIST_INCLUDE,
          skip: (page - 1) * limit,
          take: limit,
          orderBy: { createdAt: 'desc' },
        }),
        this.prisma.document.count({ where }),
        this.prisma.document.count({
          where: { ...where, status: DocumentStatus.draft },
        }),
        this.prisma.document.count({
          where: { ...where, status: DocumentStatus.confirmed },
        }),
      ]);

    return matchListContract({
      items: items.map((document) => withPvStatus(document)),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        draftCount,
        confirmedCount,
      },
    });
  }

  private buildDocumentListFilter(
    findAllDocumentsDto: FindAllDocumentsDto,
    user: JwtPayload,
  ): Prisma.DocumentWhereInput {
    const { status, dateFrom, dateTo, search, thirdPartyId } =
      findAllDocumentsDto;

    return {
      type: { in: this.findTypesVisibleToUser(findAllDocumentsDto, user) },
      ...(status && { status }),
      ...buildDocumentDateFilter(dateFrom, dateTo),
      ...(search && { number: { contains: search } }),
      ...(thirdPartyId && { thirdPartyId }),
    };
  }

  // Tipos pedidos se intersecan con los visibles del rol; fuera de alcance da lista vacía, nunca 403.
  private findTypesVisibleToUser(
    findAllDocumentsDto: FindAllDocumentsDto,
    user: JwtPayload,
  ): DocumentType[] {
    const visibleTypes = findVisibleDocumentTypes(user.permissions);
    const requestedTypes = getRequestedTypes(
      findAllDocumentsDto.type,
      findAllDocumentsDto.types,
    );
    if (!requestedTypes) return visibleTypes;
    return requestedTypes.filter((documentType) =>
      visibleTypes.includes(documentType),
    );
  }

  /** Bandeja de Administración: CM oficiales confirmadas que aún no tienen una CMO confirmada enlazada (los borradores no la ocultan). */
  async findPendingOfficialPurchases(dto: FindPendingOfficialPurchasesDto) {
    const { page = 1, limit = 20, supplierId, search, dateFrom, dateTo } = dto;
    const term = search?.trim();

    const where: Prisma.DocumentWhereInput = {
      type: DocumentType.CM,
      status: DocumentStatus.confirmed,
      officialPurchase: true,
      derivedDocuments: {
        none: {
          type: DocumentType.CMO,
          status: DocumentStatus.confirmed,
        },
      },
      ...(supplierId && { thirdPartyId: supplierId }),
      date: buildDateColumnRange(dateFrom, dateTo),
      ...(term && {
        OR: [
          { number: { contains: term } },
          { supplierInvoiceNumber: { contains: term, mode: 'insensitive' } },
        ],
      }),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.document.findMany({
        where,
        select: PENDING_PURCHASE_SELECT,
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.document.count({ where }),
    ]);

    return matchPendingContract({
      items,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    });
  }

  /** Detalle pedido por un usuario: además del documento, valida que su rol pueda ver ese tipo. */
  async findDocumentDetailForUser(id: string, user: JwtPayload) {
    const document = await this.findDocumentDetail(id);
    assertCanViewDocument(user.permissions, document.type);
    return document;
  }

  async findDocumentDetail(id: string) {
    const document = await this.prisma.document.findUnique({
      where: { id },
      include: DETAIL_INCLUDE,
    });

    if (!document) {
      throw new NotFoundException('Documento no encontrado');
    }

    return matchDetailContract(withPvStatus(document));
  }

  /** Datos mínimos para el PDF. Solo documentos confirmados: un borrador todavía puede cambiar y un PDF de algo no definitivo confunde. */
  async findConfirmedDocumentForPrint(
    id: string,
    user: JwtPayload,
  ): Promise<DocumentForPrint> {
    const document = await this.prisma.document.findUnique({
      where: { id },
      include: PRINT_INCLUDE,
    });

    if (!document) {
      throw new NotFoundException('Documento no encontrado');
    }

    assertCanViewDocument(user.permissions, document.type);
    assertDocumentIsConfirmed(document);

    return document;
  }

  /** Cupo de crédito del cliente: límite, usado y disponible, en pesos. Lo usa la pantalla de venta a crédito. */
  async getCreditLimitSummary(customerId: string) {
    return matchCreditLimitContract(
      await getCreditLimitSummary(this.prisma, customerId),
    );
  }

  /** Saldos a favor del cliente disponibles para aplicar en una venta (distinto del cupo de crédito). */
  async findAvailableCustomerCredits(customerId: string) {
    const credits = await this.prisma.customerCredit.findMany({
      where: {
        customerId,
        usableIn: 'facturacion',
        status: 'available',
        balance: { gt: 0 },
      },
      orderBy: { createdAt: 'asc' },
      select: AVAILABLE_CREDIT_SELECT,
    });

    const totalAvailable = credits.reduce(
      (sum, credit) => sum + Number(credit.balance),
      0,
    );

    return matchAvailableCreditsContract({ credits, totalAvailable });
  }
}
