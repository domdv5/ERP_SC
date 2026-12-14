import { BadRequestException, Injectable } from '@nestjs/common';
import { WarehouseType } from '@prisma/client';
import { CreateBinDto, UpdateBinDto } from './dto';
import { PrismaService } from '@/prisma/prisma.service';
import { matchContract } from '@/common/types';
import type { Bin } from '@/contracts';

const matchBinContract = matchContract<Bin>();
const matchBinsContract = matchContract<Bin[]>();

@Injectable()
export class BinsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    createBinDto: CreateBinDto,
    zoneId: string,
    warehouseId: string,
  ) {
    await this.assertWarehouseIsNotStore(warehouseId);
    return matchBinContract(
      await this.prisma.bin.create({ data: { ...createBinDto, zoneId } }),
    );
  }

  // Los bultos solo viven en bodegas de almacenamiento (`warehouse`), no en tiendas (`store`).
  private async assertWarehouseIsNotStore(warehouseId: string) {
    const warehouse = await this.prisma.warehouse.findUnique({
      where: { id: warehouseId },
      select: { type: true },
    });
    if (warehouse?.type === WarehouseType.store) {
      throw new BadRequestException(
        'No se pueden crear bultos en una bodega tipo almacén',
      );
    }
  }

  async update(updateBinDto: UpdateBinDto, id: string) {
    await this.assertBinIsNotInStore(id);
    return matchBinContract(
      await this.prisma.bin.update({ where: { id }, data: updateBinDto }),
    );
  }

  // Un bin que no existe pasa: el update da P2025 → 404 en el filtro global.
  private async assertBinIsNotInStore(binId: string) {
    const bin = await this.prisma.bin.findUnique({
      where: { id: binId },
      include: { zone: { select: { warehouse: { select: { type: true } } } } },
    });
    if (bin?.zone.warehouse.type === WarehouseType.store) {
      throw new BadRequestException(
        'No se pueden gestionar bultos en una bodega tipo almacén',
      );
    }
  }

  async findZoneBins(zoneId: string) {
    return matchBinsContract(
      await this.prisma.bin.findMany({ where: { zoneId } }),
    );
  }
}
