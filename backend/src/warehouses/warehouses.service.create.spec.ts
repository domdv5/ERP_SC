import { ConflictException } from '@nestjs/common';
import { WarehouseType } from '@prisma/client';
import { PrismaService } from '@/prisma/prisma.service';
import { WarehousesService } from './warehouses.service';

describe('WarehousesService.create: una sola tienda activa', () => {
  const prisma = {
    warehouse: { findFirst: jest.fn(), create: jest.fn() },
  };
  const service = new WarehousesService(prisma as unknown as PrismaService);

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.warehouse.create.mockResolvedValue({ id: 'w2' });
  });

  it('rechaza una segunda tienda activa y no escribe nada', async () => {
    prisma.warehouse.findFirst.mockResolvedValue({ id: 'w1' });

    await expect(
      service.create({ name: 'Tienda 2', type: WarehouseType.store }),
    ).rejects.toThrow(
      new ConflictException(
        'Ya existe una tienda activa; solo puede haber una',
      ),
    );
    expect(prisma.warehouse.create).not.toHaveBeenCalled();
  });

  it('crea la tienda si no hay otra activa', async () => {
    prisma.warehouse.findFirst.mockResolvedValue(null);

    await service.create({ name: 'Tienda', type: WarehouseType.store });

    expect(prisma.warehouse.findFirst).toHaveBeenCalledWith({
      where: { type: WarehouseType.store, active: true },
      select: { id: true },
    });
    expect(prisma.warehouse.create).toHaveBeenCalled();
  });

  it('una bodega de almacenamiento no revisa la tienda', async () => {
    await service.create({ name: 'Bodega 2', type: WarehouseType.warehouse });

    expect(prisma.warehouse.findFirst).not.toHaveBeenCalled();
    expect(prisma.warehouse.create).toHaveBeenCalled();
  });
});
