import { ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@/prisma/prisma.service';
import { ZonesService } from './zones.service';

describe('ZonesService: zonas compartidas entre bodegas', () => {
  const prisma = {
    zone: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      createMany: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    warehouse: { findMany: jest.fn() },
    $transaction: jest.fn(),
  };
  const service = new ZonesService(prisma as unknown as PrismaService);

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation(
      (callback: (tx: typeof prisma) => unknown) => callback(prisma),
    );
  });

  describe('crear', () => {
    it('rechaza un nombre repetido en la bodega y no crea nada', async () => {
      prisma.zone.findFirst.mockResolvedValue({ id: 'z1' });

      await expect(
        service.createZoneInActiveWarehouses({ name: 'Zona A' }, 'w1'),
      ).rejects.toThrow(
        new ConflictException(
          'Ya existe una zona con ese nombre en esta bodega',
        ),
      );
      expect(prisma.zone.createMany).not.toHaveBeenCalled();
    });

    it('crea la zona en todas las bodegas activas y devuelve la de la URL', async () => {
      prisma.zone.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({
        id: 'z-w1',
        warehouseId: 'w1',
        name: 'Zona A',
      });
      prisma.warehouse.findMany.mockResolvedValue([{ id: 'w1' }, { id: 'w2' }]);

      const zone = await service.createZoneInActiveWarehouses(
        { name: 'Zona A' },
        'w1',
      );

      expect(prisma.warehouse.findMany).toHaveBeenCalledWith({
        where: { active: true },
        select: { id: true },
      });
      expect(prisma.zone.createMany).toHaveBeenCalledWith({
        data: [
          { warehouseId: 'w1', name: 'Zona A' },
          { warehouseId: 'w2', name: 'Zona A' },
        ],
        skipDuplicates: true,
      });
      expect(zone).toEqual({ id: 'z-w1', warehouseId: 'w1', name: 'Zona A' });
    });
  });

  describe('editar', () => {
    const current = {
      id: 'z1',
      warehouseId: 'w1',
      name: 'Zona A',
      active: true,
    };

    it('el cambio de nombre se propaga a las zonas gemelas de las otras bodegas', async () => {
      prisma.zone.findUnique.mockResolvedValue(current);
      prisma.zone.update.mockResolvedValue({ ...current, name: 'Zona B' });

      await service.update({ name: 'Zona B', active: false }, 'z1');

      expect(prisma.zone.update).toHaveBeenCalledWith({
        where: { id: 'z1' },
        data: { name: 'Zona B', active: false },
      });
      expect(prisma.zone.updateMany).toHaveBeenCalledWith({
        where: { name: 'Zona A', id: { not: 'z1' } },
        data: { name: 'Zona B' },
      });
    });

    it('activar o desactivar solo toca la zona de esta bodega', async () => {
      prisma.zone.findUnique.mockResolvedValue(current);
      prisma.zone.update.mockResolvedValue({ ...current, active: false });

      await service.update({ name: 'Zona A', active: false }, 'z1');

      expect(prisma.zone.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'z1' },
          data: expect.objectContaining({ active: false }),
        }),
      );
      expect(prisma.zone.updateMany).not.toHaveBeenCalled();
    });

    it('una zona que no existe da 404 y no escribe nada', async () => {
      prisma.zone.findUnique.mockResolvedValue(null);

      await expect(service.update({ name: 'Zona B' }, 'z9')).rejects.toThrow(
        new NotFoundException('Zona no encontrada'),
      );
      expect(prisma.zone.update).not.toHaveBeenCalled();
      expect(prisma.zone.updateMany).not.toHaveBeenCalled();
    });
  });
});
