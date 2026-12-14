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

const BIN_STOCKS_INCLUDE = {
  binStocks: { select: { productId: true, quantity: true } },
} satisfies Prisma.BinInclude;

const ZONES_WITH_BINS_INCLUDE = {
  zones: { include: { bins: { include: BIN_STOCKS_INCLUDE } } },
} satisfies Prisma.WarehouseInclude;

type BinWithStocks = Prisma.BinGetPayload<{
  include: typeof BIN_STOCKS_INCLUDE;
}>;

@Injectable()
export class WarehousesService {
  constructor(private readonly prisma: PrismaService) {}

  async findActiveWarehouses() {
    return matchListContract(
      await this.prisma.warehouse.findMany({
        where: { active: true },
        include: { _count: { select: { zones: true } } },
        orderBy: { name: 'asc' },
      }),
    );
  }

  async findWarehouseWithZonesAndBins(id: string) {
    const warehouse = await this.prisma.warehouse.findUnique({
      where: { id },
      include: ZONES_WITH_BINS_INCLUDE,
    });

    if (!warehouse) {
      return matchDetailContract(null);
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
    const { binStocks, ...binFields } = bin;
    const stockDetail = binStocks
      .filter((binStock) => binStock.quantity > 0)
      .map((binStock) => ({
        productId: binStock.productId,
        quantity: binStock.quantity,
      }));
    // `occupied` no se persiste: se deriva en vivo de BinStock para que nunca
    // quede desincronizado (un bin queda libre automáticamente al vaciarse).
    const occupied = stockDetail.length > 0;

    return { ...binFields, occupied, binStocks: stockDetail };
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
