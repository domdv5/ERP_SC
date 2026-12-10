import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@/prisma/prisma.service';
import { DocumentType } from '@/common/enums';
import { getReservedByProduct } from '@/documents/helpers/reservation.helpers';
import { ProductsService } from './products.service';

jest.mock('@/documents/helpers/reservation.helpers');

describe('ProductsService disponible', () => {
  const prisma = {
    product: { findFirst: jest.fn(), count: jest.fn() },
    paginated: { product: { findPage: jest.fn() } },
    warehouse: { findMany: jest.fn() },
    $transaction: jest.fn((queries: Promise<unknown>[]) =>
      Promise.all(queries),
    ),
  };
  const service = new ProductsService(prisma as unknown as PrismaService);
  const reservedMock = jest.mocked(getReservedByProduct);

  const productWithStock = {
    id: 'p1',
    code: 'A1',
    inventoryRecords: [
      { warehouseId: 'w1', quantity: 6 },
      { warehouseId: 'w2', quantity: 4 },
      { warehouseId: 'w-inactive', quantity: 99 },
    ],
  };
  const pageWithStock = {
    items: [productWithStock],
    meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
  };

  // Almacén vende (store); Bodega solo almacena. PV reserva 3 y REM 2.
  function mockWarehousesAndReservations() {
    prisma.warehouse.findMany.mockResolvedValue([
      { id: 'w1', name: 'Almacén', type: 'store' },
      { id: 'w2', name: 'Bodega', type: 'warehouse' },
    ]);
    reservedMock.mockImplementation((_prisma, _ids, options) =>
      Promise.resolve(
        new Map([['p1', options?.types?.[0] === DocumentType.PV ? 3 : 2]]),
      ),
    );
  }

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.$transaction.mockImplementation((queries: Promise<unknown>[]) =>
      Promise.all(queries),
    );
  });

  it('availableStock = stock en bodegas activas - reservado PV - reservado REM', async () => {
    prisma.product.findFirst.mockResolvedValue(productWithStock);
    mockWarehousesAndReservations();

    const result = await service.findByCode('a1');

    expect(result.availableStock).toBe(5);
    expect(result).not.toHaveProperty('inventoryRecords');
    expect(prisma.warehouse.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { active: true } }),
    );
  });

  it('availableToSell = stock solo del Almacén (tipo store) - reservado PV - reservado REM', async () => {
    prisma.product.findFirst.mockResolvedValue(productWithStock);
    mockWarehousesAndReservations();

    const result = await service.findByCode('a1');

    expect(result.availableToSell).toBe(1);
  });

  it('por código trae el stock de cada bodega activa (traslados lo usan al pistolear)', async () => {
    prisma.product.findFirst.mockResolvedValue(productWithStock);
    mockWarehousesAndReservations();

    const result = await service.findByCode('a1');

    expect(result.stockByWarehouse).toEqual([
      expect.objectContaining({
        warehouseId: 'w1',
        warehouseName: 'Almacén',
        quantity: 6,
      }),
      expect.objectContaining({
        warehouseId: 'w2',
        warehouseName: 'Bodega',
        quantity: 4,
      }),
    ]);
  });

  it('disponible por bodega: la tienda descuenta PV y REM, la bodega física no (misma regla que al confirmar)', async () => {
    prisma.product.findFirst.mockResolvedValue(productWithStock);
    mockWarehousesAndReservations();

    const result = await service.findByCode('a1');

    expect(
      result.stockByWarehouse.map(({ warehouseId, available }) => ({
        warehouseId,
        available,
      })),
    ).toEqual([
      { warehouseId: 'w1', available: 1 },
      { warehouseId: 'w2', available: 4 },
    ]);
  });

  it('el listado trae el mismo disponible por bodega', async () => {
    prisma.paginated.product.findPage.mockResolvedValue(pageWithStock);
    prisma.product.count.mockResolvedValue(1);
    mockWarehousesAndReservations();

    const result = await service.findAll({});

    expect(
      result.items[0].stockByWarehouse.map(({ available }) => available),
    ).toEqual([1, 4]);
  });

  it('el listado trae availableToSell solo del Almacén y availableStock total', async () => {
    prisma.paginated.product.findPage.mockResolvedValue(pageWithStock);
    prisma.product.count.mockResolvedValue(1);
    mockWarehousesAndReservations();

    const result = await service.findAll({});

    expect(result.items[0].availableStock).toBe(5);
    expect(result.items[0].availableToSell).toBe(1);
    expect(prisma.warehouse.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { active: true } }),
    );
  });

  it('lanza 404 si el código no existe', async () => {
    prisma.product.findFirst.mockResolvedValue(null);

    await expect(service.findByCode('nope')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});

describe('ProductsService: precio mínimo vs precio de venta', () => {
  const prisma = {
    product: { create: jest.fn(), update: jest.fn(), findUnique: jest.fn() },
  };
  const service = new ProductsService(prisma as unknown as PrismaService);
  const message = 'El precio mínimo no puede ser mayor que el precio de venta';

  beforeEach(() => {
    jest.resetAllMocks();
  });

  it('create rechaza mínimo mayor que venta y no escribe', async () => {
    await expect(
      service.create({ salePrice: 100, minSalePrice: 101 } as never),
    ).rejects.toThrow(new BadRequestException(message));
    expect(prisma.product.create).not.toHaveBeenCalled();
  });

  it('create acepta mínimo igual a venta', async () => {
    prisma.product.create.mockResolvedValue({});
    await service.create({ salePrice: 100, minSalePrice: 100 } as never);
    expect(prisma.product.create).toHaveBeenCalled();
  });

  it('update rechaza mínimo mayor que venta y no escribe', async () => {
    await expect(
      service.update('p1', { salePrice: 100, minSalePrice: 150 }),
    ).rejects.toThrow(new BadRequestException(message));
    expect(prisma.product.update).not.toHaveBeenCalled();
  });

  it('update rechaza bajar solo la venta por debajo del mínimo guardado', async () => {
    prisma.product.findUnique.mockResolvedValue({
      salePrice: 200,
      minSalePrice: 150,
    });
    await expect(service.update('p1', { salePrice: 100 })).rejects.toThrow(
      new BadRequestException(message),
    );
    expect(prisma.product.update).not.toHaveBeenCalled();
  });

  it('update rechaza subir solo el mínimo por encima de la venta guardada', async () => {
    prisma.product.findUnique.mockResolvedValue({
      salePrice: 200,
      minSalePrice: 150,
    });
    await expect(service.update('p1', { minSalePrice: 250 })).rejects.toThrow(
      new BadRequestException(message),
    );
  });

  it('update sin precios no consulta ni valida', async () => {
    prisma.product.update.mockResolvedValue({});
    await service.update('p1', { description: 'Nueva' });
    expect(prisma.product.findUnique).not.toHaveBeenCalled();
    expect(prisma.product.update).toHaveBeenCalled();
  });
});
