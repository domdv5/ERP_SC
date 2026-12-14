import { BadRequestException } from '@nestjs/common';
import { WarehouseType } from '@prisma/client';
import { PrismaService } from '@/prisma/prisma.service';
import { BinsService } from './bins.service';

describe('BinsService: los bultos no viven en la tienda', () => {
  const prisma = {
    warehouse: { findUnique: jest.fn() },
    bin: { findUnique: jest.fn(), create: jest.fn(), update: jest.fn() },
  };
  const service = new BinsService(prisma as unknown as PrismaService);

  const binInWarehouseOfType = (type: WarehouseType) => ({
    id: 'b1',
    zone: { warehouse: { type } },
  });

  beforeEach(() => jest.clearAllMocks());

  it('rechaza crear un bulto en la tienda y no escribe nada', async () => {
    prisma.warehouse.findUnique.mockResolvedValue({
      type: WarehouseType.store,
    });

    await expect(service.create({ code: 10 }, 'z1', 'w-store')).rejects.toThrow(
      new BadRequestException(
        'No se pueden crear bultos en una bodega tipo almacén',
      ),
    );
    expect(prisma.bin.create).not.toHaveBeenCalled();
  });

  it('crea el bulto en una bodega de almacenamiento', async () => {
    prisma.warehouse.findUnique.mockResolvedValue({
      type: WarehouseType.warehouse,
    });

    await service.create({ code: 10 }, 'z1', 'w1');

    expect(prisma.bin.create).toHaveBeenCalledWith({
      data: { code: 10, zoneId: 'z1' },
    });
  });

  it('rechaza editar un bulto de la tienda y no escribe nada', async () => {
    prisma.bin.findUnique.mockResolvedValue(
      binInWarehouseOfType(WarehouseType.store),
    );

    await expect(service.update({ code: 11 }, 'b1')).rejects.toThrow(
      new BadRequestException(
        'No se pueden gestionar bultos en una bodega tipo almacén',
      ),
    );
    expect(prisma.bin.update).not.toHaveBeenCalled();
  });

  it('edita un bulto de una bodega de almacenamiento', async () => {
    prisma.bin.findUnique.mockResolvedValue(
      binInWarehouseOfType(WarehouseType.warehouse),
    );

    await service.update({ code: 11 }, 'b1');

    expect(prisma.bin.update).toHaveBeenCalledWith({
      where: { id: 'b1' },
      data: { code: 11 },
    });
  });
});
