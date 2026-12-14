import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CreateZoneDto, UpdateZoneDto } from './dto';
import { PrismaService } from '@/prisma/prisma.service';
import { matchContract } from '@/common/types';
import type { Zone } from '@/contracts';

const matchZoneContract = matchContract<Zone>();
const matchOptionalZoneContract = matchContract<Zone | null>();
const matchZonesContract = matchContract<Zone[]>();

@Injectable()
export class ZonesService {
  constructor(private readonly prisma: PrismaService) {}

  async createZoneInActiveWarehouses(
    createZoneDto: CreateZoneDto,
    warehouseId: string,
  ) {
    const { name } = createZoneDto;

    const zone = await this.prisma.$transaction(async (tx) => {
      await this.assertZoneNameIsFree(tx, warehouseId, name);
      await this.addZoneToActiveWarehouses(tx, name);
      // Contrato del endpoint sin cambios: devuelve la zona de la bodega de la URL.
      return tx.zone.findFirst({ where: { warehouseId, name } });
    });
    return matchOptionalZoneContract(zone);
  }

  private async assertZoneNameIsFree(
    tx: Prisma.TransactionClient,
    warehouseId: string,
    name: string,
  ) {
    const existing = await tx.zone.findFirst({
      where: { warehouseId, name },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException(
        'Ya existe una zona con ese nombre en esta bodega',
      );
    }
  }

  // Una zona es transversal: se replica a todas las bodegas activas (skipDuplicates la hace idempotente).
  private async addZoneToActiveWarehouses(
    tx: Prisma.TransactionClient,
    name: string,
  ) {
    const activeWarehouses = await tx.warehouse.findMany({
      where: { active: true },
      select: { id: true },
    });
    await tx.zone.createMany({
      data: activeWarehouses.map((warehouse) => ({
        warehouseId: warehouse.id,
        name,
      })),
      skipDuplicates: true,
    });
  }

  async findWarehouseZones(warehouseId: string) {
    return matchZonesContract(
      await this.prisma.zone.findMany({ where: { warehouseId } }),
    );
  }

  async update(updateZoneDto: UpdateZoneDto, zoneId: string) {
    const { name, active } = updateZoneDto;

    const current = await this.prisma.zone.findUnique({
      where: { id: zoneId },
    });
    if (!current) {
      throw new NotFoundException('Zona no encontrada');
    }

    const isRename = name !== undefined && name !== current.name;

    // Sin rename: solo se toca esta zona. `active` es estado local por bodega.
    if (!isRename) {
      return matchZoneContract(
        await this.prisma.zone.update({
          where: { id: zoneId },
          data: { active },
        }),
      );
    }

    return matchZoneContract(
      await this.renameZoneInAllWarehouses(zoneId, current.name, name, active),
    );
  }

  // El rename se propaga a las zonas gemelas de las otras bodegas; si el nombre nuevo ya existe ahí, P2002 → 409.
  private renameZoneInAllWarehouses(
    zoneId: string,
    currentName: string,
    newName: string,
    active: boolean | undefined,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const renamed = await tx.zone.update({
        where: { id: zoneId },
        data: { name: newName, active },
      });
      await tx.zone.updateMany({
        where: { name: currentName, id: { not: zoneId } },
        data: { name: newName },
      });
      return renamed;
    });
  }
}
