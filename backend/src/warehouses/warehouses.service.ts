import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, WarehouseType } from '@prisma/client';
import { PrismaService } from '@/prisma/prisma.service';
import { CreateWarehouseDto, UpdateWarehouseDto } from './dto/index';
import { matchContract } from '@/common/types';
import type {
  WarehouseDetail,
  WarehouseListItem,
  WarehouseRecord,
} from '@/contracts';

const matchListContract = matchContract<WarehouseListItem[]>();
const matchDetailContract = matchContract<WarehouseDetail | null>();
const matchRecordContract = matchContract<WarehouseRecord>();

type BinWithStocks = Prisma.BinGetPayload<{
  include: { binStocks: { select: { productId: true; quantity: true } } };
}>;

@Injectable()
export class WarehousesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return matchListContract(
      await this.prisma.warehouse.findMany({
        where: { active: true },
        include: { _count: { select: { zones: true } } },
        orderBy: { name: 'asc' },
      }),
    );
  }

  async findOne(id: string) {
    const warehouse = await this.prisma.warehouse.findUnique({
      where: { id },
      include: {
        zones: {
          include: {
            bins: {
              include: {
                binStocks: { select: { productId: true, quantity: true } },
              },
            },
          },
        },
      },
    });

    if (!warehouse) {
      return matchDetailContract(warehouse);
    }

    return matchDetailContract({
      ...warehouse,
      zones: warehouse.zones.map((zone) => ({
        ...zone,
        bins: zone.bins.map((bin) => this.buildBinOccupancy(bin)),
      })),
    });
  }

  private buildBinOccupancy(bin: BinWithStocks) {
    const { binStocks, ...rest } = bin;
    const stockDetail = binStocks
      .filter((s) => s.quantity > 0)
      .map((s) => ({ productId: s.productId, quantity: s.quantity }));
    // `occupied` no se persiste: se deriva en vivo de BinStock para que nunca
    // quede desincronizado (un bin queda libre automáticamente al vaciarse).
    const occupied = stockDetail.length > 0;

    return { ...rest, occupied, binStocks: stockDetail };
  }

  async create(createWarehouseDto: CreateWarehouseDto) {
    if (createWarehouseDto.type === WarehouseType.store) {
      await this.assertNoActiveStore();
    }
    return matchRecordContract(
      await this.prisma.warehouse.create({ data: createWarehouseDto }),
    );
  }

  // Las ventas toman "la" tienda activa: con dos, el stock saldría de cualquiera
  private async assertNoActiveStore() {
    const activeStore = await this.prisma.warehouse.findFirst({
      where: { type: WarehouseType.store, active: true },
      select: { id: true },
    });
    if (activeStore) {
      throw new ConflictException(
        'Ya existe una tienda activa; solo puede haber una',
      );
    }
  }

  async update(id: string, updateWarehouseDto: UpdateWarehouseDto) {
    const current = await this.prisma.warehouse.findUnique({
      where: { id },
      select: { type: true },
    });

    if (!current) {
      throw new NotFoundException('Bodega no encontrada');
    }

    // Cambiar tienda ↔ bodega dejaría el POS sin tienda
    if (updateWarehouseDto.type && updateWarehouseDto.type !== current.type) {
      throw new BadRequestException(
        'El tipo de una bodega no se puede cambiar después de crearla',
      );
    }

    return matchRecordContract(
      await this.prisma.warehouse.update({
        where: { id },
        data: updateWarehouseDto,
      }),
    );
  }
}
