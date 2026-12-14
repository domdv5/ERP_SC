import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Customer, Prisma, Supplier } from '@prisma/client';
import {
  CreateThirdPartyDto,
  FindAllThirdPartiesDto,
  UpdateCustomerBranchDto,
  UpdateThirdPartyDto,
} from './dto/index';
import { PrismaService } from '@/prisma/prisma.service';
import type { JwtPayload } from '@/common/types';
import {
  missingThirdPartyRoles,
  ThirdPartyRole,
  ThirdPartyRoleFlags,
} from './helpers/third-party-permissions';
import { matchContract } from '@/common/types';
import {
  getCreditLimitSummaries,
  type CreditLimitSummary,
} from '@/documents/helpers/credit.helpers';
import { canSeeCustomerCredit } from './helpers/credit-visibility';
import { cleanDocumentNumber } from './helpers/document-number';
import { normalizeDocumentSearch } from './helpers/document-search';
import type {
  CustomerBranch,
  SupplierBrand,
  ThirdPartyCreated,
  ThirdPartyDetail,
  ThirdPartyListResponse,
  ThirdPartyRecord,
} from '@/contracts';

const matchListContract = matchContract<ThirdPartyListResponse>();
const matchDetailContract = matchContract<ThirdPartyDetail>();
const matchCreatedContract = matchContract<ThirdPartyCreated>();
const matchRecordContract = matchContract<ThirdPartyRecord>();
const matchBranchContract = matchContract<CustomerBranch>();
const matchBrandContract = matchContract<SupplierBrand>();

const ROLE_LABELS: Record<ThirdPartyRole, string> = {
  customer: 'cliente',
  supplier: 'proveedor',
  seller: 'vendedor',
  receiver: 'recibe mercancía',
};

const CITY_INCLUDE = {
  city: { include: { department: true } },
} satisfies Prisma.ThirdPartyInclude;

const ACTIVE_BRANCHES_INCLUDE = {
  branches: {
    where: { active: true },
    orderBy: { name: 'asc' },
    include: CITY_INCLUDE,
  },
} satisfies Prisma.CustomerInclude;

const THIRD_PARTY_DETAIL_INCLUDE = {
  ...CITY_INCLUDE,
  customer: { include: ACTIVE_BRANCHES_INCLUDE },
  supplier: { include: { brands: { where: { active: true } } } },
} satisfies Prisma.ThirdPartyInclude;

type ThirdPartyListItem = Prisma.ThirdPartyGetPayload<{
  include: typeof THIRD_PARTY_DETAIL_INCLUDE;
}>;

@Injectable()
export class ThirdPartiesService {
  constructor(private readonly prisma: PrismaService) {}

  async findThirdPartiesPage(
    findAllThirdPartiesDto: FindAllThirdPartiesDto,
    user: JwtPayload,
  ) {
    const { page = 1, limit = 20 } = findAllThirdPartiesDto;
    const where = this.buildThirdPartyFilter(findAllThirdPartiesDto);

    const [items, total, customerCount, supplierCount] =
      await this.prisma.$transaction([
        this.prisma.thirdParty.findMany({
          where,
          include: THIRD_PARTY_DETAIL_INCLUDE,
          skip: (page - 1) * limit,
          take: limit,
          orderBy: { createdAt: 'desc' },
        }),
        this.prisma.thirdParty.count({ where }),
        this.prisma.thirdParty.count({ where: { ...where, isCustomer: true } }),
        this.prisma.thirdParty.count({ where: { ...where, isSupplier: true } }),
      ]);

    const listItems = await this.addCreditSummaries(items, user);

    return matchListContract({
      items: listItems,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        customerCount,
        supplierCount,
      },
    });
  }

  async findOne(id: string) {
    const thirdParty = await this.prisma.thirdParty.findUnique({
      where: { id },
      include: THIRD_PARTY_DETAIL_INCLUDE,
    });
    if (!thirdParty) {
      throw new NotFoundException('Tercero no encontrado.');
    }
    return matchDetailContract(thirdParty);
  }

  async create(createThirdPartyDto: CreateThirdPartyDto, user: JwtPayload) {
    this.assertRolePermissions(user, null, createThirdPartyDto, 'registrar');
    this.assertCanSetCreditLimit(user, createThirdPartyDto.creditLimit);
    this.assertHasAtLeastOneRole(createThirdPartyDto);
    this.assertLegalPersonUsesNit(createThirdPartyDto);

    const {
      isCustomer,
      isSupplier,
      creditLimit,
      discount,
      sellerId,
      internalNumber,
      brands,
      branches,
      discountNotes,
      ...thirdPartyData
    } = createThirdPartyDto;
    const documentNumber = cleanDocumentNumber(
      thirdPartyData.documentType,
      thirdPartyData.documentNumber,
    );

    const created = await this.prisma.$transaction(async (tx) => {
      const thirdParty = await tx.thirdParty.create({
        data: {
          ...thirdPartyData,
          documentNumber,
          isCustomer: !!isCustomer,
          isSupplier: !!isSupplier,
        },
      });
      const customer = await this.createCustomerProfile(
        tx,
        thirdParty.id,
        createThirdPartyDto,
      );
      const supplier = await this.createSupplierProfile(
        tx,
        thirdParty.id,
        createThirdPartyDto,
      );
      return { ...thirdParty, customer, supplier };
    });

    return matchCreatedContract(created);
  }

  async renameBrand(
    supplierId: string,
    brandId: string,
    name: string,
    user: JwtPayload,
  ) {
    await this.assertCanEdit(supplierId, {}, user);

    return matchBrandContract(
      await this.prisma.brand.update({
        where: { id: brandId, supplierId },
        data: { name },
      }),
    );
  }

  async updateBranch(
    customerId: string,
    branchId: string,
    dto: UpdateCustomerBranchDto,
    user: JwtPayload,
  ) {
    await this.assertCanEdit(customerId, {}, user);

    return matchBranchContract(
      await this.prisma.customerBranch.update({
        where: { id: branchId, customerId },
        data: dto,
      }),
    );
  }

  async deactivateThirdParty(id: string, userId: string) {
    return matchRecordContract(
      await this.prisma.thirdParty.update({
        where: { id },
        data: {
          isActive: false,
          deletedAt: new Date(),
          deletedById: userId,
        },
      }),
    );
  }

  async reactivate(id: string) {
    return matchRecordContract(
      await this.prisma.thirdParty.update({
        where: { id },
        data: {
          isActive: true,
          deletedAt: null,
          deletedById: null,
        },
      }),
    );
  }

  async update(
    id: string,
    updateThirdPartyDto: UpdateThirdPartyDto,
    user: JwtPayload,
  ) {
    const current = await this.assertCanEdit(id, updateThirdPartyDto, user);
    this.assertCanSetCreditLimit(user, updateThirdPartyDto.creditLimit);
    const documentNumber = this.cleanUpdatedDocumentNumber(
      updateThirdPartyDto,
      current,
    );

    const {
      isCustomer,
      isSupplier,
      creditLimit,
      discount,
      sellerId,
      internalNumber,
      brands,
      branches,
      discountNotes,
      ...thirdPartyData
    } = updateThirdPartyDto;

    return this.prisma.$transaction(async (tx) => {
      // La relación de proveedor tiene que existir antes de que las marcas apunten a ella
      const updated = await tx.thirdParty.update({
        where: { id },
        data: {
          ...thirdPartyData,
          ...(documentNumber !== undefined && { documentNumber }),
          ...(isCustomer !== undefined && { isCustomer }),
          ...(isSupplier !== undefined && { isSupplier }),
          customer: this.buildCustomerChange(updateThirdPartyDto),
          supplier: this.buildSupplierChange(updateThirdPartyDto),
        },
      });

      // Solo si el PATCH tocó los roles: no bloquea terceros viejos sin rol en ediciones no relacionadas
      if (this.touchesRoles(updateThirdPartyDto)) {
        this.assertHasAtLeastOneRole(updated);
      }
      if (
        updateThirdPartyDto.personType !== undefined ||
        updateThirdPartyDto.documentType !== undefined
      ) {
        this.assertLegalPersonUsesNit(updated);
      }

      if (isSupplier && brands !== undefined) {
        // Las marcas nunca se eliminan (los productos las referencian por id); skipDuplicates evita nombres repetidos
        await tx.brand.createMany({
          data: brands.map((name) => ({ name, supplierId: id })),
          skipDuplicates: true,
        });
      }

      if (isCustomer && branches !== undefined) {
        // Las sucursales nunca se eliminan (los documentos las referencian por id); skipDuplicates evita nombres repetidos
        await tx.customerBranch.createMany({
          data: branches.map((branch) => ({ ...branch, customerId: id })),
          skipDuplicates: true,
        });
      }

      return matchDetailContract(
        await tx.thirdParty.findUniqueOrThrow({
          where: { id },
          include: THIRD_PARTY_DETAIL_INCLUDE,
        }),
      );
    });
  }

  private buildThirdPartyFilter(
    dto: FindAllThirdPartiesDto,
  ): Prisma.ThirdPartyWhereInput {
    const { search, isCustomer, isSupplier, isSeller, isReceiver, isActive } =
      dto;
    return {
      isActive: isActive !== undefined ? isActive : true,
      ...(isCustomer !== undefined && { isCustomer }),
      ...(isSupplier !== undefined && { isSupplier }),
      ...(isSeller !== undefined && { isSeller }),
      ...(isReceiver !== undefined && { isReceiver }),
      ...(search && { OR: this.buildSearchFilter(search) }),
    };
  }

  private buildSearchFilter(search: string): Prisma.ThirdPartyWhereInput[] {
    const filters: Prisma.ThirdPartyWhereInput[] = [
      { name: { contains: search, mode: 'insensitive' } },
      { documentNumber: { contains: search, mode: 'insensitive' } },
    ];
    // El NIT se guarda sin puntos ni dígito: también se busca el texto normalizado
    const documentSearch = normalizeDocumentSearch(search);
    if (documentSearch && documentSearch !== search) {
      filters.push({
        documentNumber: { contains: documentSearch, mode: 'insensitive' },
      });
    }
    // En la empresa se conoce más la marca que el proveedor: la marca también lo encuentra
    filters.push({
      supplier: {
        brands: {
          some: {
            active: true,
            name: { contains: search, mode: 'insensitive' },
          },
        },
      },
    });
    return filters;
  }

  private async addCreditSummaries(
    items: ThirdPartyListItem[],
    user: JwtPayload,
  ): Promise<Array<ThirdPartyListItem & { credit?: CreditLimitSummary }>> {
    if (!canSeeCustomerCredit(user.permissions)) return items;

    const summaries = await getCreditLimitSummaries(
      this.prisma,
      items.flatMap((item) => (item.customer ? [item.customer.id] : [])),
    );
    return items.map((item) => {
      const credit = item.customer && summaries.get(item.customer.id);
      return credit ? { ...item, credit } : item;
    });
  }

  private async createCustomerProfile(
    tx: Prisma.TransactionClient,
    id: string,
    dto: CreateThirdPartyDto,
  ): Promise<Customer | null> {
    if (!dto.isCustomer) return null;
    const { creditLimit, discount, sellerId, branches } = dto;
    return tx.customer.create({
      data: {
        id,
        creditLimit,
        discount,
        sellerId,
        ...(branches?.length && {
          branches: { createMany: { data: branches } },
        }),
      },
    });
  }

  private async createSupplierProfile(
    tx: Prisma.TransactionClient,
    id: string,
    dto: CreateThirdPartyDto,
  ): Promise<Supplier | null> {
    if (!dto.isSupplier) return null;
    const { internalNumber, discountNotes, brands } = dto;
    return tx.supplier.create({
      data: {
        id,
        internalNumber,
        discountNotes,
        brands: {
          createMany: { data: brands.map((name: string) => ({ name })) },
        },
      },
    });
  }

  // Limpiar el número depende del tipo: si el PATCH cambia solo uno de los dos, el otro se toma de lo guardado
  private cleanUpdatedDocumentNumber(
    dto: UpdateThirdPartyDto,
    current: { documentType: string; documentNumber: string },
  ) {
    if (dto.documentType === undefined && dto.documentNumber === undefined) {
      return undefined;
    }
    return cleanDocumentNumber(
      dto.documentType ?? current.documentType,
      dto.documentNumber ?? current.documentNumber,
    );
  }

  private buildCustomerChange({
    isCustomer,
    creditLimit,
    discount,
    sellerId,
  }: UpdateThirdPartyDto) {
    if (!isCustomer) return undefined;
    const profile = { creditLimit, discount, sellerId };
    return { upsert: { create: profile, update: profile } };
  }

  // Crear el proveedor exige internalNumber; sin él solo se actualizan las notas de descuento
  private buildSupplierChange({
    isSupplier,
    internalNumber,
    discountNotes,
  }: UpdateThirdPartyDto) {
    if (!isSupplier) return undefined;
    if (internalNumber !== undefined) {
      const profile = { internalNumber, discountNotes };
      return { upsert: { create: profile, update: profile } };
    }
    if (discountNotes !== undefined) return { update: { discountNotes } };
    return undefined;
  }

  private touchesRoles(dto: UpdateThirdPartyDto) {
    return (
      dto.isCustomer !== undefined ||
      dto.isSupplier !== undefined ||
      dto.isSeller !== undefined ||
      dto.isReceiver !== undefined
    );
  }

  private assertHasAtLeastOneRole(roles: ThirdPartyRoleFlags) {
    if (
      !roles.isCustomer &&
      !roles.isSupplier &&
      !roles.isSeller &&
      !roles.isReceiver
    ) {
      throw new BadRequestException(
        'El tercero debe tener al menos un rol: cliente, proveedor, vendedor o recibe mercancía.',
      );
    }
  }

  private assertLegalPersonUsesNit(thirdParty: {
    personType?: string;
    documentType?: string;
  }) {
    if (
      thirdParty.personType === 'juridica' &&
      thirdParty.documentType !== 'NIT'
    ) {
      throw new BadRequestException(
        'Una persona jurídica debe usar NIT como tipo de documento.',
      );
    }
  }

  private assertRolePermissions(
    user: JwtPayload,
    current: ThirdPartyRoleFlags | null,
    change: ThirdPartyRoleFlags,
    verb: 'registrar' | 'editar',
  ) {
    const missing = missingThirdPartyRoles(user.permissions, current, change);
    if (missing.length > 0) {
      throw new ForbiddenException(
        `No tiene permiso para ${verb} terceros de tipo ${missing.map((role) => ROLE_LABELS[role]).join(', ')}`,
      );
    }
  }

  // El cupo de crédito lo decide cuentas, no quien registra al cliente
  private assertCanSetCreditLimit(user: JwtPayload, creditLimit?: number) {
    if (
      creditLimit !== undefined &&
      !user.permissions.includes('customer.credit.update')
    ) {
      throw new ForbiddenException(
        'No tiene permiso para modificar el límite de crédito.',
      );
    }
  }

  private async assertCanEdit(
    id: string,
    change: ThirdPartyRoleFlags,
    user: JwtPayload,
  ) {
    const current = await this.prisma.thirdParty.findUnique({
      where: { id },
      select: {
        isCustomer: true,
        isSupplier: true,
        isSeller: true,
        isReceiver: true,
        documentType: true,
        documentNumber: true,
      },
    });
    if (!current) {
      throw new NotFoundException('Tercero no encontrado.');
    }
    this.assertRolePermissions(user, current, change, 'editar');
    return current;
  }
}
