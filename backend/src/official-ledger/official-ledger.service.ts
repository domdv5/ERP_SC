import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DocumentStatus, DocumentType } from '@/common/enums';
import {
  buildDateColumnRange,
  toDateColumnValue,
} from '@/common/utils/date-range.util';
import { PrismaService } from '@/prisma/prisma.service';
import { matchContract } from '@/common/types';
import { toNumberFields } from '@/common/utils/raw-query.util';
import type {
  OfficialLedgerListResponse,
  OfficialLedgerProductDetail,
} from '@/contracts';
import {
  FindOfficialLedgerDto,
  FindOfficialLedgerMovementsDto,
} from './dto/index';

const matchListContract = matchContract<OfficialLedgerListResponse>();
const matchProductContract = matchContract<OfficialLedgerProductDetail>();

interface LedgerAmounts {
  opening: number;
  purchased: number;
  sold: number;
}

interface LedgerRow extends LedgerAmounts {
  product_id: string;
  code: string;
  description: string;
}

interface LedgerTotalsRow extends LedgerAmounts {
  total: number;
}

const LEDGER_FIELDS = ['opening', 'purchased', 'sold'] as const;

const PRODUCT_NAME_SELECT = {
  id: true,
  code: true,
  description: true,
} satisfies Prisma.ProductSelect;

const LEDGER_ITEM_SELECT = {
  quantity: true,
  document: {
    select: {
      id: true,
      type: true,
      number: true,
      date: true,
      thirdParty: { select: { name: true } },
    },
  },
} satisfies Prisma.DocumentItemSelect;

type LedgerItem = Prisma.DocumentItemGetPayload<{
  select: typeof LEDGER_ITEM_SELECT;
}>;

/** Libro de control oficial: saldo por producto derivado en vivo de CMO (+) y POSO (−) confirmadas; puede quedar negativo y nunca bloquea. */
@Injectable()
export class OfficialLedgerService {
  constructor(private readonly prisma: PrismaService) {}

  async findOfficialLedgerBalances(dto: FindOfficialLedgerDto) {
    const { page = 1, limit = 20, dateFrom, dateTo, search } = dto;
    // Solo valida las fechas: el SQL arma su propio filtro.
    buildDateColumnRange(dateFrom, dateTo);

    const balancesSql = this.buildBalancesByProductSql(
      dateFrom,
      dateTo,
      search,
    );
    const [rawRows, rawTotalsRows] = await this.prisma.$transaction([
      this.prisma.$queryRaw<LedgerRow[]>`
        WITH agg AS (${balancesSql})
        SELECT * FROM agg ORDER BY code
        LIMIT ${limit} OFFSET ${(page - 1) * limit}
      `,
      this.prisma.$queryRaw<LedgerTotalsRow[]>`
        WITH agg AS (${balancesSql})
        SELECT COUNT(*)::int AS total,
          COALESCE(SUM(opening), 0)::int AS opening,
          COALESCE(SUM(purchased), 0)::int AS purchased,
          COALESCE(SUM(sold), 0)::int AS sold
        FROM agg
      `,
    ]);

    const rows = toNumberFields(rawRows, LEDGER_FIELDS);
    const [totals] = toNumberFields(rawTotalsRows, ['total', ...LEDGER_FIELDS]);

    return matchListContract({
      items: rows.map((row) => ({
        productId: row.product_id,
        code: row.code,
        name: row.description,
        ...this.toLedgerBalance(row),
      })),
      meta: {
        total: totals.total,
        page,
        limit,
        totalPages: Math.ceil(totals.total / limit),
        totals: this.toLedgerBalance(totals),
      },
    });
  }

  async findProductMovements(
    productId: string,
    dto: FindOfficialLedgerMovementsDto,
  ) {
    const { dateFrom, dateTo } = dto;
    const dateRange = buildDateColumnRange(dateFrom, dateTo);
    const product = await this.findProductOrThrow(productId);

    const [items, purchasedBefore, soldBefore] = await this.prisma.$transaction(
      [
        this.findLedgerItems(productId, dateRange),
        this.sumMovementsBeforeDate(productId, DocumentType.CMO, dateFrom),
        this.sumMovementsBeforeDate(productId, DocumentType.POSO, dateFrom),
      ],
      // RepeatableRead: con READ COMMITTED cada consulta toma su propio snapshot y el saldo inicial podría no cuadrar con los movimientos.
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    const openingBalance =
      (purchasedBefore._sum.quantity ?? 0) - (soldBefore._sum.quantity ?? 0);
    const { movements, closingBalance } = this.buildMovementsWithBalance(
      items,
      openingBalance,
    );

    return matchProductContract({
      product: {
        id: product.id,
        code: product.code,
        name: product.description,
      },
      openingBalance,
      closingBalance,
      movements,
    });
  }

  // Un solo GROUP BY por producto con agregación condicional; el HAVING oculta productos cuyo neto previo y rango son cero.
  private buildBalancesByProductSql(
    dateFrom?: string,
    dateTo?: string,
    search?: string,
  ) {
    const beforeFrom = dateFrom
      ? Prisma.sql`d.date < ${dateFrom}::date`
      : Prisma.sql`FALSE`;
    const inRange = dateFrom
      ? Prisma.sql`d.date >= ${dateFrom}::date`
      : Prisma.sql`TRUE`;
    const untilDateTo = dateTo
      ? Prisma.sql`AND d.date <= ${dateTo}::date`
      : Prisma.empty;

    const opening = Prisma.sql`COALESCE(SUM(CASE WHEN ${beforeFrom} THEN
          CASE d.type WHEN 'CMO' THEN di.quantity ELSE -di.quantity END
        END), 0)`;
    const purchased = Prisma.sql`COALESCE(SUM(CASE WHEN ${inRange} AND d.type = 'CMO' THEN di.quantity END), 0)`;
    const sold = Prisma.sql`COALESCE(SUM(CASE WHEN ${inRange} AND d.type = 'POSO' THEN di.quantity END), 0)`;

    return Prisma.sql`
      SELECT p.id AS product_id, p.code, p.description,
        ${opening}::int AS opening,
        ${purchased}::int AS purchased,
        ${sold}::int AS sold
      FROM document_item di
      JOIN document d ON d.id = di.document_id
      JOIN product p ON p.id = di.product_id
      WHERE d.type IN ('CMO', 'POSO') AND d.status = 'confirmed'
        ${untilDateTo} ${this.buildProductSearchSql(search)}
      GROUP BY p.id, p.code, p.description
      HAVING ${opening} <> 0 OR ${purchased} <> 0 OR ${sold} <> 0
    `;
  }

  private buildProductSearchSql(search?: string) {
    const term = search?.trim();
    if (!term) return Prisma.empty;

    const pattern = `%${this.escapeLike(term)}%`;
    return Prisma.sql`AND (p.code ILIKE ${pattern} OR p.description ILIKE ${pattern})`;
  }

  /** Escapa los comodines de ILIKE para que el término se busque literal. */
  private escapeLike(term: string) {
    return term.replace(/[\\%_]/g, (char) => `\\${char}`);
  }

  private toLedgerBalance(amounts: LedgerAmounts) {
    return {
      openingBalance: amounts.opening,
      purchased: amounts.purchased,
      sold: amounts.sold,
      closingBalance: amounts.opening + amounts.purchased - amounts.sold,
    };
  }

  private async findProductOrThrow(productId: string) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      select: PRODUCT_NAME_SELECT,
    });
    if (!product) {
      throw new NotFoundException('Producto no encontrado');
    }
    return product;
  }

  private findLedgerItems(productId: string, dateRange: Prisma.DateTimeFilter) {
    return this.prisma.documentItem.findMany({
      where: {
        productId,
        document: {
          type: { in: [DocumentType.CMO, DocumentType.POSO] },
          status: DocumentStatus.confirmed,
          date: dateRange,
        },
      },
      select: LEDGER_ITEM_SELECT,
      orderBy: [
        { document: { date: 'asc' } },
        { document: { createdAt: 'asc' } },
        { id: 'asc' },
      ],
    });
  }

  private buildMovementsWithBalance(
    items: LedgerItem[],
    openingBalance: number,
  ) {
    let runningBalance = openingBalance;
    const movements = items.map((item) => {
      const quantity =
        item.document.type === DocumentType.CMO
          ? item.quantity
          : -item.quantity;
      runningBalance += quantity;

      return {
        date: item.document.date,
        documentId: item.document.id,
        type: item.document.type,
        number: item.document.number,
        thirdPartyName: item.document.thirdParty?.name ?? null,
        quantity,
        runningBalance,
      };
    });

    return { movements, closingBalance: runningBalance };
  }

  // Sin dateFrom el corte es la época Unix: no matchea nada y el saldo inicial queda en 0.
  private sumMovementsBeforeDate(
    productId: string,
    type: DocumentType,
    dateFrom?: string,
  ) {
    return this.prisma.documentItem.aggregate({
      where: {
        productId,
        document: {
          type,
          status: DocumentStatus.confirmed,
          date: {
            lt: dateFrom ? toDateColumnValue(dateFrom) : new Date(0),
          },
        },
      },
      _sum: { quantity: true },
    });
  }
}
