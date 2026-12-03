import { BadRequestException, NotFoundException } from '@nestjs/common';
import { WarehouseType } from '@prisma/client';
import { PrismaService } from '@/prisma/prisma.service';
import { WarehousesService } from './warehouses.service';

describe('WarehousesService.update: el tipo no se cambia', () => {
  const prisma = {
    warehouse: { findUnique: jest.fn(), update: jest.fn() },
  };
  const service = new WarehousesService(prisma as unknown as PrismaService);

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.warehouse.findUnique.mockResolvedValue({
      type: WarehouseType.store,
    });
    prisma.warehouse.update.mockResolvedValue({ id: 'w1' });
  });

  it('rechaza cambiar el tipo y no escribe nada', async () => {
    await expect(
      service.update('w1', { type: WarehouseType.warehouse }),
    ).rejects.toThrow(
      new BadRequestException(
        'El tipo de una bodega no se puede cambiar después de crearla',
      ),
    );
    expect(prisma.warehouse.update).not.toHaveBeenCalled();
  });

  it('permite editar solo el nombre', async () => {
    await service.update('w1', { name: 'Nueva' });

    expect(prisma.warehouse.update).toHaveBeenCalledWith({
      where: { id: 'w1' },
      data: { name: 'Nueva' },
    });
  });

  it('acepta el mismo tipo sin error', async () => {
    await service.update('w1', { type: WarehouseType.store, name: 'Nueva' });

    expect(prisma.warehouse.update).toHaveBeenCalledTimes(1);
  });

  it('responde 404 si la bodega no existe', async () => {
    prisma.warehouse.findUnique.mockResolvedValue(null);

    await expect(service.update('w1', { name: 'X' })).rejects.toThrow(
      NotFoundException,
    );
    expect(prisma.warehouse.update).not.toHaveBeenCalled();
  });
});
