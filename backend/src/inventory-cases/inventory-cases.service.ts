import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  InventoryCaseCause,
  InventoryCaseStatus,
  MovementType,
  Prisma,
} from '@prisma/client';
import { DocumentStatus } from '@/common/enums';
import { matchContract } from '@/common/types';
import { PrismaService } from '@/prisma/prisma.service';
import type {
  InventoryCaseDetail,
  InventoryCaseListResponse,
  InventoryCaseOpenCount,
  InventoryCaseReport,
  InventoryCaseWarehouse,
} from '@/contracts/index';
import {
  CLOSE_MESSAGES,
  CloseInventoryCaseDto,
  FindInventoryCasesDto,
} from './dto/index';
import {
  buildBogotaDayRange,
  buildReport,
  roundToOneDecimal,
  startOfMonthInBogota,
  wholeDaysBetween,
} from './helpers/inventory-case.helpers';

const USER_REF = { select: { id: true, name: true } } as const;
const DOCUMENT_REF = {
  select: { id: true, type: true, number: true },
} as const;

const ROW_INCLUDE = {
  product: {
    select: {
      id: true,
      code: true,
      description: true,
      brand: { select: { name: true } },
    },
  },
  warehouse: { select: { id: true, name: true } },
  document: {
    select: { id: true, type: true, number: true, user: USER_REF },
  },
} satisfies Prisma.InventoryCaseInclude;

const DETAIL_INCLUDE = {
  ...ROW_INCLUDE,
  document: {
    select: {
      id: true,
      type: true,
      number: true,
      notes: true,
      user: USER_REF,
    },
  },
  originDocument: DOCUMENT_REF,
  closedBy: USER_REF,
  reopenedBy: USER_REF,
} satisfies Prisma.InventoryCaseInclude;

const MOVEMENT_SELECT = {
  id: true,
  createdAt: true,
  movementType: true,
  quantity: true,
  previousStock: true,
  newStock: true,
  document: DOCUMENT_REF,
  user: USER_REF,
} satisfies Prisma.InventoryMovementSelect;

const CLOSED_CASE_TIMES_SELECT = {
  cause: true,
  createdAt: true,
  closedAt: true,
} satisfies Prisma.InventoryCaseSelect;

const CASE_TO_CHANGE_SELECT = {
  status: true,
  cause: true,
  document: { select: { status: true } },
  productId: true,
  warehouseId: true,
  quantity: true,
  documentItemId: true,
} satisfies Prisma.InventoryCaseSelect;

const REPORT_CASE_SELECT = {
  status: true,
  cause: true,
  quantity: true,
  productId: true,
  warehouseId: true,
  product: { select: { code: true, description: true } },
  warehouse: { select: { name: true } },
  documentItem: { select: { unitCost: true } },
} satisfies Prisma.InventoryCaseSelect;

type CaseRow = Prisma.InventoryCaseGetPayload<{ include: typeof ROW_INCLUDE }>;
type ClosedCaseTimes = Prisma.InventoryCaseGetPayload<{
  select: typeof CLOSED_CASE_TIMES_SELECT;
}>;
type CaseToChange = Prisma.InventoryCaseGetPayload<{
  select: typeof CASE_TO_CHANGE_SELECT;
}>;

const TRAIL_SIZE = 10;
const DAY_MS = 24 * 60 * 60 * 1000;

const matchListContract = matchContract<InventoryCaseListResponse>();
const matchDetailContract = matchContract<InventoryCaseDetail>();
const matchReportContract = matchContract<InventoryCaseReport>();
const matchWarehousesContract = matchContract<InventoryCaseWarehouse[]>();
const matchOpenCountContract = matchContract<InventoryCaseOpenCount>();

@Injectable()
export class InventoryCasesService {
  constructor(private readonly prisma: PrismaService) {}

  async findInventoryCasesPage(findInventoryCasesDto: FindInventoryCasesDto) {
    const { page = 1, limit = 20 } = findInventoryCasesDto;
    const now = new Date();
    const where = this.buildCaseFilter(findInventoryCasesDto);

    const [items, total, openCount, closedThisMonth] =
      await this.prisma.$transaction([
        this.prisma.inventoryCase.findMany({
          where,
          include: ROW_INCLUDE,
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          skip: (page - 1) * limit,
          take: limit,
        }),
        this.prisma.inventoryCase.count({ where }),
        // Los contadores no dependen de los filtros de la bandeja.
        this.prisma.inventoryCase.count({
          where: { status: InventoryCaseStatus.open },
        }),
        this.prisma.inventoryCase.findMany({
          where: {
            status: InventoryCaseStatus.closed,
            closedAt: { gte: startOfMonthInBogota(now) },
          },
          select: CLOSED_CASE_TIMES_SELECT,
        }),
      ]);

    return matchListContract({
      items: items.map((item) => this.toRow(item, now)),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        openCount,
        ...this.calculateClosingStats(closedThisMonth),
      },
    });
  }

  async findWarehouses() {
    return matchWarehousesContract(
      await this.prisma.warehouse.findMany({
        where: { active: true },
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      }),
    );
  }

  async countOpenCases() {
    const count = await this.prisma.inventoryCase.count({
      where: { status: InventoryCaseStatus.open },
    });
    return matchOpenCountContract({ count });
  }

  async findInventoryCaseDetail(id: string) {
    const inventoryCase = await this.prisma.inventoryCase.findUnique({
      where: { id },
      include: DETAIL_INCLUDE,
    });
    if (!inventoryCase) throw new NotFoundException('Caso no encontrado');

    const { movements, suggestedOriginDocumentId } =
      await this.findTrail(inventoryCase);

    return matchDetailContract({
      ...this.toRow(inventoryCase, new Date()),
      cause: inventoryCase.cause,
      justification: inventoryCase.justification,
      originDocument: inventoryCase.originDocument,
      closedBy: inventoryCase.closedBy,
      reopenedBy: inventoryCase.reopenedBy,
      reopenedAt: inventoryCase.reopenedAt,
      notes: inventoryCase.document.notes,
      movements,
      suggestedOriginDocumentId,
    });
  }

  async close(
    id: string,
    closeInventoryCaseDto: CloseInventoryCaseDto,
    userId: string,
  ) {
    const { cause, originDocumentId } = closeInventoryCaseDto;
    const justification = closeInventoryCaseDto.justification?.trim() ?? '';
    this.assertCloseInputValid(cause, justification);

    const inventoryCase = await this.findCaseToChange(id);
    if (inventoryCase.status !== InventoryCaseStatus.open) {
      throw new ConflictException('El caso ya está cerrado');
    }
    if (originDocumentId) {
      await this.assertOriginIsCaseMovement(inventoryCase, originDocumentId);
    }

    // El filtro por estado evita que dos personas cierren el mismo caso a la vez.
    const { count } = await this.prisma.inventoryCase.updateMany({
      where: { id, status: InventoryCaseStatus.open },
      data: {
        status: InventoryCaseStatus.closed,
        cause,
        justification,
        originDocumentId: originDocumentId ?? null,
        closedById: userId,
        closedAt: new Date(),
      },
    });
    if (count === 0) {
      throw new ConflictException('El caso ya fue cerrado por otra persona');
    }

    return this.findInventoryCaseDetail(id);
  }

  async reopen(id: string, userId: string) {
    const inventoryCase = await this.findCaseToChange(id);
    this.assertCaseCanReopen(inventoryCase);

    const { count } = await this.prisma.inventoryCase.updateMany({
      where: { id, status: InventoryCaseStatus.closed },
      data: {
        status: InventoryCaseStatus.open,
        cause: null,
        justification: null,
        originDocumentId: null,
        closedById: null,
        closedAt: null,
        reopenedById: userId,
        reopenedAt: new Date(),
      },
    });
    if (count === 0) {
      throw new ConflictException('El caso ya fue reabierto por otra persona');
    }

    return this.findInventoryCaseDetail(id);
  }

  async findCasesReport(
    range: { from: Date; to: Date },
    warehouseId: string | null,
  ) {
    const cases = await this.prisma.inventoryCase.findMany({
      where: {
        createdAt: buildBogotaDayRange(
          this.toDateKey(range.from),
          this.toDateKey(range.to),
        ),
        ...(warehouseId && { warehouseId }),
      },
      select: REPORT_CASE_SELECT,
    });

    return matchReportContract(buildReport(cases));
  }

  // Los cerrados por anulación del ajuste los cierra el sistema: no miden el trabajo del encargado.
  private calculateClosingStats(closedCases: ClosedCaseTimes[]) {
    const worked = closedCases.filter(
      (closedCase) => closedCase.cause !== InventoryCaseCause.ajuste_anulado,
    );
    const totalMs = worked.reduce(
      (sum, closedCase) =>
        sum + (closedCase.closedAt!.getTime() - closedCase.createdAt.getTime()),
      0,
    );

    return {
      closedThisMonth: worked.length,
      avgDaysToClose: worked.length
        ? roundToOneDecimal(totalMs / worked.length / DAY_MS)
        : null,
    };
  }

  private assertCloseInputValid(
    cause: InventoryCaseCause,
    justification: string,
  ) {
    if (cause === InventoryCaseCause.ajuste_anulado) {
      throw new BadRequestException(CLOSE_MESSAGES.systemCause);
    }
    if (!justification) {
      throw new BadRequestException(CLOSE_MESSAGES.justificationRequired);
    }
    if (justification.length > 1000) {
      throw new BadRequestException(CLOSE_MESSAGES.justificationTooLong);
    }
  }

  private async assertOriginIsCaseMovement(
    inventoryCase: CaseToChange,
    originDocumentId: string,
  ) {
    const { movements } = await this.findTrail(inventoryCase);
    const isCaseMovement = movements.some(
      (movement) => movement.document?.id === originDocumentId,
    );
    if (!isCaseMovement) {
      throw new BadRequestException(
        'El documento de origen debe ser uno de los movimientos del caso',
      );
    }
  }

  private assertCaseCanReopen(inventoryCase: CaseToChange) {
    if (inventoryCase.status !== InventoryCaseStatus.closed) {
      throw new ConflictException('Solo se pueden reabrir casos cerrados');
    }
    if (inventoryCase.cause === InventoryCaseCause.ajuste_anulado) {
      throw new BadRequestException(
        'No se puede reabrir un caso cerrado por anulación del ajuste',
      );
    }
    // Cerrado a mano y anulado después: reabrirlo dejaría un caso abierto sobre un ajuste que ya no existe.
    if (inventoryCase.document.status === DocumentStatus.voided) {
      throw new BadRequestException(
        'No se puede reabrir: el ajuste de este caso fue anulado',
      );
    }
  }

  private buildCaseFilter(
    findInventoryCasesDto: FindInventoryCasesDto,
  ): Prisma.InventoryCaseWhereInput {
    const { status, warehouseId, from, to } = findInventoryCasesDto;
    const search = findInventoryCasesDto.search?.trim();
    const createdAt = buildBogotaDayRange(from, to);

    return {
      ...(status && { status }),
      ...(warehouseId && { warehouseId }),
      ...(createdAt && { createdAt }),
      ...(search && { product: this.buildProductSearchFilter(search) }),
    };
  }

  private buildProductSearchFilter(search: string): Prisma.ProductWhereInput {
    return {
      OR: [
        { code: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ],
    };
  }

  private toRow(item: CaseRow, now: Date) {
    const { product, document } = item;
    return {
      id: item.id,
      number: item.number,
      createdAt: item.createdAt,
      product: {
        id: product.id,
        code: product.code,
        description: product.description,
        brandName: product.brand.name,
      },
      warehouse: item.warehouse,
      quantity: item.quantity,
      stockBefore: item.stockBefore,
      stockAfter: item.stockAfter,
      adjustmentDocument: {
        id: document.id,
        type: document.type,
        number: document.number,
      },
      adjustedBy: document.user,
      status: item.status,
      closedAt: item.closedAt,
      daysOpen: wholeDaysBetween(item.createdAt, item.closedAt ?? now),
    };
  }

  private toDateKey(date: Date) {
    return date.toISOString().slice(0, 10);
  }

  private async findCaseToChange(id: string) {
    const inventoryCase = await this.prisma.inventoryCase.findUnique({
      where: { id },
      select: CASE_TO_CHANGE_SELECT,
    });
    if (!inventoryCase) throw new NotFoundException('Caso no encontrado');
    return inventoryCase;
  }

  /** Pistas del kardex: los últimos movimientos hasta el ajuste (incluido) y, como sugerencia, la salida anterior que sacó justo las unidades ajustadas. */
  private async findTrail(item: {
    productId: string;
    warehouseId: string;
    quantity: number;
    documentItemId: string;
  }) {
    const { productId, warehouseId } = item;
    const adjustment = await this.prisma.inventoryMovement.findFirst({
      where: {
        documentItemId: item.documentItemId,
        productId,
        warehouseId,
        movementType: MovementType.adjustment,
      },
      select: { createdAt: true },
    });
    if (!adjustment) return { movements: [], suggestedOriginDocumentId: null };

    const latest = await this.prisma.inventoryMovement.findMany({
      where: {
        productId,
        warehouseId,
        createdAt: { lte: adjustment.createdAt },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: TRAIL_SIZE,
      select: MOVEMENT_SELECT,
    });

    // Solo entre los movimientos mostrados: close() acepta como origen únicamente esos.
    const origin = latest.find(
      (movement) =>
        movement.createdAt < adjustment.createdAt &&
        movement.quantity === -item.quantity &&
        movement.document,
    );

    return {
      movements: latest.reverse(),
      suggestedOriginDocumentId: origin?.document?.id ?? null,
    };
  }
}
