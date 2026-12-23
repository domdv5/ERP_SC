import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  CreateProductDto,
  FindAllProductsDto,
  UpdateProductDto,
} from './dto/index';
import { PrismaService } from '@/prisma/prisma.service';
import { DocumentType } from '@/common/enums';
import { getReservedByProduct } from '@/documents/helpers/reservation.helpers';
import { matchContract } from '@/common/types';
import type {
  BrandOption,
  Gender,
  ProductCategory,
  ProductByCode,
  ProductDetail,
  ProductListResponse,
  ProductLocationsResult,
  ProductRecord,
} from '@/contracts';

const matchListContract = matchContract<ProductListResponse>();
const matchByCodeContract = matchContract<ProductByCode>();
const matchOptionalDetailContract = matchContract<ProductDetail | null>();
const matchLocationsContract = matchContract<ProductLocationsResult>();
const matchRecordContract = matchContract<ProductRecord>();
const matchBrandsContract = matchContract<BrandOption[]>();
const matchGendersContract = matchContract<Gender[]>();
const matchCategoriesContract = matchContract<ProductCategory[]>();

const PRODUCT_WITH_STOCK_INCLUDE = {
  brand: true,
  gender: true,
  category: true,
  inventoryRecords: { select: { warehouseId: true, quantity: true } },
} satisfies Prisma.ProductInclude;

const PRODUCT_LIST_INCLUDE = {
  ...PRODUCT_WITH_STOCK_INCLUDE,
  brand: {
    include: {
      supplier: { select: { thirdParty: { select: { name: true } } } },
    },
  },
} satisfies Prisma.ProductInclude;

const PRODUCT_LOCATIONS_SELECT = {
  id: true,
  code: true,
  description: true,
  brand: { select: { id: true, name: true } },
  active: true,
  unitOfMeasure: true,
} satisfies Prisma.ProductSelect;

const NO_RESERVATION = { reservedQuantity: 0, remisionQuantity: 0 };

type InventoryRecord = { warehouseId: string; quantity: number };
type ActiveWarehouse = { id: string; name: string; type: string };
type Reservation = typeof NO_RESERVATION;

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async findProductsPage(findAllProductsDto: FindAllProductsDto) {
    const { page = 1, limit = 20 } = findAllProductsDto;
    const where = await this.buildProductFilter(findAllProductsDto);

    const [products, total, activeCount, inStockCount, activeWarehouses] =
      await this.prisma.$transaction([
        this.prisma.product.findMany({
          where,
          include: PRODUCT_LIST_INCLUDE,
          skip: (page - 1) * limit,
          take: limit,
          orderBy: { createdAt: 'desc' },
        }),
        this.prisma.product.count({ where }),
        this.prisma.product.count({ where: { ...where, active: true } }),
        this.prisma.product.count({
          where: {
            ...where,
            inventoryRecords: { some: { quantity: { gt: 0 } } },
          },
        }),
        this.findActiveWarehouses(),
      ]);

    // Las reservas van después de la transacción: necesitan los ids de la página
    const reservations = await this.findReservations(
      products.map((product) => product.id),
    );

    return matchListContract({
      items: products.map(({ inventoryRecords, ...product }) => {
        const reservation = reservations.get(product.id) ?? NO_RESERVATION;
        return {
          ...product,
          ...this.buildProductStock(
            inventoryRecords,
            activeWarehouses,
            reservation,
          ),
          ...reservation,
        };
      }),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        activeCount,
        inStockCount,
      },
    });
  }

  async findProductWithStockByCode(code: string) {
    const product = await this.prisma.product.findFirst({
      where: { code: { equals: code, mode: 'insensitive' } },
      include: PRODUCT_WITH_STOCK_INCLUDE,
    });
    if (!product) {
      throw new NotFoundException('Producto no encontrado');
    }

    const [activeWarehouses, reservations] = await Promise.all([
      this.findActiveWarehouses(),
      this.findReservations([product.id]),
    ]);

    const { inventoryRecords, ...productData } = product;
    const { stockByWarehouse, availableStock, availableToSell } =
      this.buildProductStock(
        inventoryRecords,
        activeWarehouses,
        reservations.get(product.id) ?? NO_RESERVATION,
      );

    return matchByCodeContract({
      ...productData,
      stockByWarehouse,
      availableStock,
      availableToSell,
    });
  }

  async findLocationsByCode(code: string) {
    const product = await this.prisma.product.findFirst({
      where: { code: { equals: code, mode: 'insensitive' } },
      select: PRODUCT_LOCATIONS_SELECT,
    });
    if (!product) {
      throw new NotFoundException('Producto no encontrado');
    }

    const [binStocks, inventoryRecords] = await this.prisma.$transaction([
      this.prisma.binStock.findMany({
        where: { productId: product.id, quantity: { gt: 0 } },
        include: { bin: { include: { zone: true } }, warehouse: true },
        orderBy: [{ warehouse: { name: 'asc' } }],
      }),
      this.prisma.inventory.findMany({
        where: { productId: product.id },
        include: { warehouse: { select: { id: true, name: true } } },
      }),
    ]);

    const totalBinQuantity = this.sumQuantities(binStocks);

    // Solo los traslados llenan el stock por bulto; el total en bultos puede ser menor al de la bodega (stock sin bulto asignado, no sin stock).
    return matchLocationsContract({
      product,
      locations: binStocks.map((binStock) => ({
        warehouseId: binStock.warehouseId,
        warehouseName: binStock.warehouse.name,
        zoneName: binStock.bin.zone.name,
        binCode: binStock.bin.code,
        quantity: binStock.quantity,
      })),
      warehouseTotals: inventoryRecords.map((inventory) => ({
        warehouseId: inventory.warehouseId,
        warehouseName: inventory.warehouse.name,
        quantity: inventory.quantity,
      })),
      totalBinQuantity,
      hasUnassignedStock:
        this.sumQuantities(inventoryRecords) > totalBinQuantity,
    });
  }

  async create(createProductDto: CreateProductDto) {
    this.assertMinPriceNotAboveSalePrice(
      createProductDto.salePrice,
      createProductDto.minSalePrice,
    );
    return matchRecordContract(
      await this.prisma.product.create({ data: { ...createProductDto } }),
    );
  }

  async findOne(id: string) {
    return matchOptionalDetailContract(
      await this.prisma.product.findUnique({
        where: { id },
        include: { brand: true, gender: true, category: true },
      }),
    );
  }

  async update(id: string, updateProductDto: UpdateProductDto) {
    await this.assertUpdatedPricesValid(id, updateProductDto);
    return matchRecordContract(
      await this.prisma.product.update({
        where: { id },
        data: { ...updateProductDto },
      }),
    );
  }

  async deactivateProduct(id: string, userId: string) {
    return matchRecordContract(
      await this.prisma.product.update({
        where: { id },
        data: {
          active: false,
          deletedAt: new Date(),
          deletedById: userId,
        },
      }),
    );
  }

  async reactivate(id: string) {
    return matchRecordContract(
      await this.prisma.product.update({
        where: { id },
        data: {
          active: true,
          deletedAt: null,
          deletedById: null,
        },
      }),
    );
  }

  async getBrands() {
    return matchBrandsContract(
      await this.prisma.brand.findMany({
        where: { active: true },
        orderBy: { name: 'asc' },
        include: { supplier: { select: { internalNumber: true } } },
      }),
    );
  }

  async getGenders() {
    return matchGendersContract(
      await this.prisma.gender.findMany({
        where: { active: true },
        orderBy: { name: 'asc' },
      }),
    );
  }

  async getCategories() {
    return matchCategoriesContract(
      await this.prisma.category.findMany({
        where: { active: true },
        orderBy: { name: 'asc' },
      }),
    );
  }

  private async buildProductFilter({
    search,
    active,
    categoryId,
    brandId,
    genderId,
    supplierId,
  }: FindAllProductsDto): Promise<Prisma.ProductWhereInput> {
    const brandFilter = await this.buildBrandFilter(supplierId, brandId);
    return {
      active: active ?? true,
      ...(categoryId && { categoryId }),
      ...brandFilter,
      ...(genderId && { genderId }),
      ...(search && {
        OR: [
          { code: { contains: search, mode: 'insensitive' } },
          { legacyCode: { contains: search, mode: 'insensitive' } },
        ],
      }),
    };
  }

  // supplierId manda sobre brandId: filtra por las marcas activas de ese proveedor
  private async buildBrandFilter(
    supplierId?: string,
    brandId?: string,
  ): Promise<Prisma.ProductWhereInput> {
    if (supplierId) {
      const brands = await this.prisma.brand.findMany({
        where: { supplierId, active: true },
        select: { id: true },
      });
      return { brandId: { in: brands.map((brand) => brand.id) } };
    }
    if (brandId) return { brandId };
    return {};
  }

  // Sin async: $transaction necesita la consulta de Prisma, no una Promise
  private findActiveWarehouses() {
    return this.prisma.warehouse.findMany({
      where: { active: true },
      select: { id: true, name: true, type: true },
      orderBy: { name: 'asc' },
    });
  }

  // PV y REM se cuentan aparte porque la pantalla los muestra en columnas distintas
  private async findReservations(productIds: string[]) {
    const [reservedByProduct, remisionByProduct] = await Promise.all([
      getReservedByProduct(this.prisma, productIds, {
        types: [DocumentType.PV],
      }),
      getReservedByProduct(this.prisma, productIds, {
        types: [DocumentType.REM],
      }),
    ]);
    return new Map(
      productIds.map((productId): [string, Reservation] => [
        productId,
        {
          reservedQuantity: reservedByProduct.get(productId) ?? 0,
          remisionQuantity: remisionByProduct.get(productId) ?? 0,
        },
      ]),
    );
  }

  private buildProductStock(
    inventoryRecords: InventoryRecord[],
    warehouses: ActiveWarehouse[],
    { reservedQuantity, remisionQuantity }: Reservation,
  ) {
    const stockByWarehouse = this.buildStockByWarehouse(
      inventoryRecords,
      warehouses,
      reservedQuantity + remisionQuantity,
    );
    // Solo bodegas activas: el stock de una bodega inactiva no se cuenta
    const totalStock = this.sumQuantities(stockByWarehouse);
    return {
      stockByWarehouse,
      totalStock,
      availableStock: this.calculateAvailableStock(
        totalStock,
        reservedQuantity,
        remisionQuantity,
      ),
      availableToSell: this.calculateAvailableStock(
        this.calculateStoreStock(inventoryRecords, warehouses),
        reservedQuantity,
        remisionQuantity,
      ),
    };
  }

  private buildStockByWarehouse(
    inventoryRecords: InventoryRecord[],
    warehouses: ActiveWarehouse[],
    reservedQuantity: number,
  ) {
    return warehouses.map((warehouse) => {
      const quantity =
        inventoryRecords.find((record) => record.warehouseId === warehouse.id)
          ?.quantity ?? 0;
      return {
        warehouseId: warehouse.id,
        warehouseName: warehouse.name,
        quantity,
        // Misma regla que assertSufficientStock: la tienda descuenta las reservas PV+REM
        available:
          warehouse.type === 'store' ? quantity - reservedQuantity : quantity,
      };
    });
  }

  // Solo la tienda vende: lo de la bodega cuenta recién después del traslado
  private calculateStoreStock(
    inventoryRecords: InventoryRecord[],
    warehouses: ActiveWarehouse[],
  ) {
    const storeIds = new Set(
      warehouses
        .filter((warehouse) => warehouse.type === 'store')
        .map((warehouse) => warehouse.id),
    );
    return this.sumQuantities(
      inventoryRecords.filter((record) => storeIds.has(record.warehouseId)),
    );
  }

  // Puede ser negativo (ajuste de salida sobre stock reservado)
  private calculateAvailableStock(
    totalStock: number,
    reservedQuantity: number,
    remisionQuantity: number,
  ) {
    return totalStock - reservedQuantity - remisionQuantity;
  }

  private sumQuantities(records: { quantity: number }[]) {
    return records.reduce((sum, record) => sum + record.quantity, 0);
  }

  // Si el PATCH trae solo uno de los dos precios, el otro se compara con el guardado
  private async assertUpdatedPricesValid(
    id: string,
    { salePrice, minSalePrice }: UpdateProductDto,
  ) {
    if (salePrice === undefined && minSalePrice === undefined) return;
    if (salePrice !== undefined && minSalePrice !== undefined) {
      this.assertMinPriceNotAboveSalePrice(salePrice, minSalePrice);
      return;
    }
    const stored = await this.prisma.product.findUnique({
      where: { id },
      select: { salePrice: true, minSalePrice: true },
    });
    this.assertMinPriceNotAboveSalePrice(
      salePrice ?? Number(stored?.salePrice),
      minSalePrice ?? Number(stored?.minSalePrice),
    );
  }

  private assertMinPriceNotAboveSalePrice(
    salePrice: number,
    minSalePrice: number,
  ) {
    if (minSalePrice > salePrice) {
      throw new BadRequestException(
        'El precio mínimo no puede ser mayor que el precio de venta',
      );
    }
  }
}
