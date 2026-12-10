import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@/prisma/prisma.service';
import { AccountsPayableService } from './accounts-payable.service';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { todayInBogota } from '@/common/utils/date-range.util';
import { FindPayableSuppliersDto } from './dto/index';

const emptyPage = {
  items: [],
  meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
};

describe('AccountsPayableService: orden de las CxP', () => {
  const prisma = {
    supplier: { findUnique: jest.fn() },
    accountsPayable: {
      findMany: jest.fn(),
      count: jest.fn(),
      aggregate: jest.fn(),
    },
    supplierCredit: { findMany: jest.fn() },
    paginated: { accountsPayable: { findPage: jest.fn() } },
    $transaction: jest.fn(),
  };
  const service = new AccountsPayableService(
    prisma as unknown as PrismaService,
  );

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.accountsPayable.findMany.mockResolvedValue([]);
    prisma.supplierCredit.findMany.mockResolvedValue([]);
  });

  it('el listado ordena por último movimiento (compra o abono), el más reciente primero', async () => {
    prisma.paginated.accountsPayable.findPage.mockResolvedValue(emptyPage);
    prisma.accountsPayable.aggregate.mockResolvedValue({
      _sum: { totalAmount: null, paidAmount: null },
    });

    await service.findAll({});

    expect(
      prisma.paginated.accountsPayable.findPage.mock.calls[0][0].orderBy,
    ).toEqual([{ updatedAt: 'desc' }, { id: 'desc' }]);
  });

  it('el estado de cuenta ordena por último movimiento, el más reciente primero', async () => {
    prisma.supplier.findUnique.mockResolvedValue({
      id: 's1',
      thirdParty: { id: 's1', name: 'Proveedor' },
    });

    await service.getSupplierStatement('s1');

    expect(prisma.accountsPayable.findMany.mock.calls[0][0].orderBy).toEqual([
      { updatedAt: 'desc' },
      { id: 'desc' },
    ]);
  });
});

const decimal = (value: string) => new Prisma.Decimal(value);

type DateFilter = { gte?: Date; lte?: Date; lt?: Date };

// Evalúa el filtro de Prisma contra una fecha YYYY-MM-DD guardada como medianoche UTC (@db.Date).
const matchesDate = (filter: DateFilter, day: string) => {
  const value = new Date(`${day}T00:00:00.000Z`).getTime();
  return (
    (!filter.gte || value >= filter.gte.getTime()) &&
    (!filter.lte || value <= filter.lte.getTime()) &&
    (!filter.lt || value < filter.lt.getTime())
  );
};

describe('AccountsPayableService.findSuppliers', () => {
  const prisma = {
    $queryRaw: jest.fn(),
    $transaction: jest.fn((queries: unknown[]) => Promise.all(queries)),
  };
  const service = new AccountsPayableService(
    prisma as unknown as PrismaService,
  );
  const sqlOf = (call: unknown[]) =>
    Prisma.sql(call[0] as TemplateStringsArray, ...call.slice(1)).sql;

  const groupRow = {
    supplier_id: 's1',
    supplier_name: 'Proveedor Uno',
    payable_count: 3,
    total_amount: decimal('5000'),
    paid_amount: decimal('1250.5'),
    last_purchase_date: new Date('2026-09-01T00:00:00.000Z'),
    last_payment_date: new Date('2026-09-15T00:00:00.000Z'),
    last_movement_at: new Date('2026-09-16T15:00:00.000Z'),
    oldest_pending_date: new Date('2026-09-01T00:00:00.000Z'),
  };

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.$transaction.mockImplementation((queries: unknown[]) =>
      Promise.all(queries),
    );
    prisma.$queryRaw.mockResolvedValueOnce([groupRow]).mockResolvedValueOnce([
      {
        supplier_count: 21,
        total_amount: decimal('8000'),
        paid_amount: decimal('3000.5'),
      },
    ]);
  });

  it('una fila por proveedor con saldo derivado y las fechas del grupo', async () => {
    const result = await service.findSuppliers({ page: 1, limit: 20 });

    expect(result.items).toEqual([
      {
        supplier: { id: 's1', name: 'Proveedor Uno' },
        payableCount: 3,
        totalAmount: decimal('5000'),
        paidAmount: decimal('1250.5'),
        balance: decimal('3749.5'),
        lastPurchaseDate: new Date('2026-09-01T00:00:00.000Z'),
        lastPaymentDate: new Date('2026-09-15T00:00:00.000Z'),
        lastMovementAt: new Date('2026-09-16T15:00:00.000Z'),
        oldestPendingDays: expect.any(Number),
      },
    ]);
  });

  it('lastPaymentDate es null si el proveedor no tiene pagos', async () => {
    prisma.$queryRaw.mockReset();
    prisma.$queryRaw
      .mockResolvedValueOnce([{ ...groupRow, last_payment_date: null }])
      .mockResolvedValueOnce([
        { supplier_count: 1, total_amount: '1', paid_amount: '0' },
      ]);

    const result = await service.findSuppliers({});

    expect(result.items[0].lastPaymentDate).toBeNull();
  });

  it('la consulta de pagos cubre egresos y créditos sin egreso', async () => {
    await service.findSuppliers({});

    const sql = sqlOf(prisma.$queryRaw.mock.calls[0]);
    expect(sql).toContain('supplier_payment_allocation');
    expect(sql).toContain('sca.supplier_payment_id IS NULL');
  });

  it('meta cuenta proveedores y totaliza sobre todos los proveedores filtrados', async () => {
    const { meta } = await service.findSuppliers({ page: 2, limit: 20 });

    expect(meta).toEqual({
      total: 21,
      page: 2,
      limit: 20,
      totalPages: 2,
      totals: {
        totalAmount: decimal('8000'),
        paidAmount: decimal('3000.5'),
        balance: decimal('4999.5'),
      },
    });
  });

  it.each([
    ['with_balance', '> 0'],
    ['settled', '= 0'],
  ] as const)(
    'status=%s filtra con HAVING sobre el saldo sumado',
    async (status, operator) => {
      await service.findSuppliers({ status });

      for (const call of prisma.$queryRaw.mock.calls) {
        expect(sqlOf(call)).toContain(
          `HAVING SUM(s.total_amount) - SUM(s.paid_amount) ${operator}`,
        );
      }
    },
  );

  it('sin status no aplica HAVING', async () => {
    await service.findSuppliers({});

    for (const call of prisma.$queryRaw.mock.calls) {
      expect(sqlOf(call)).not.toContain('HAVING');
    }
  });

  it('rechaza dateFrom posterior a dateTo', async () => {
    await expect(
      service.findSuppliers({ dateFrom: '2026-10-01', dateTo: '2026-09-01' }),
    ).rejects.toThrow('dateFrom no puede ser posterior a dateTo');
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('oldestPendingDays cuenta los días desde la fecha más antigua con saldo hasta hoy en Bogotá', async () => {
    prisma.$queryRaw.mockReset();
    prisma.$queryRaw
      .mockResolvedValueOnce([
        {
          ...groupRow,
          oldest_pending_date: new Date(
            todayInBogota().getTime() - 45 * 24 * 60 * 60 * 1000,
          ),
        },
      ])
      .mockResolvedValueOnce([
        { supplier_count: 1, total_amount: '1', paid_amount: '0' },
      ]);

    const result = await service.findSuppliers({});

    expect(result.items[0].oldestPendingDays).toBe(45);
  });

  it('oldestPendingDays es null si no hay facturas con saldo', async () => {
    prisma.$queryRaw.mockReset();
    prisma.$queryRaw
      .mockResolvedValueOnce([{ ...groupRow, oldest_pending_date: null }])
      .mockResolvedValueOnce([
        { supplier_count: 1, total_amount: '1', paid_amount: '0' },
      ]);

    const result = await service.findSuppliers({});

    expect(result.items[0].oldestPendingDays).toBeNull();
  });

  it('la fecha más antigua solo considera facturas con saldo', async () => {
    await service.findSuppliers({});

    expect(sqlOf(prisma.$queryRaw.mock.calls[0])).toContain(
      'FILTER (WHERE s.total_amount - s.paid_amount > 0)',
    );
  });

  it('search también busca en marcas activas del proveedor con EXISTS (sin duplicar filas)', async () => {
    await service.findSuppliers({ search: 'prime' });

    const call = prisma.$queryRaw.mock.calls[0];
    const sql = sqlOf(call);
    expect(sql).toContain('EXISTS');
    expect(sql).toContain('FROM brand b');
    expect(sql).toContain('b.supplier_id = tp.id');
    expect(sql).toContain('b.active = true');
    expect(sql).toContain('lower(b.name)');
    expect(
      Prisma.sql(call[0] as TemplateStringsArray, ...call.slice(1)).values,
    ).toEqual(expect.arrayContaining(['prime']));
  });

  it('supplierId filtra por tp.id como parámetro; sin supplierId no hay condición', async () => {
    const id = '0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b';
    await service.findSuppliers({ supplierId: id });

    const call = prisma.$queryRaw.mock.calls[0];
    expect(sqlOf(call)).toContain('AND tp.id = ');
    expect(sqlOf(call)).not.toContain(id);
    expect(
      Prisma.sql(call[0] as TemplateStringsArray, ...call.slice(1)).values,
    ).toEqual(expect.arrayContaining([id]));
  });

  it('sin supplierId no agrega condición por tp.id', async () => {
    await service.findSuppliers({});

    expect(sqlOf(prisma.$queryRaw.mock.calls[0])).not.toContain('AND tp.id = ');
  });

  it('sin sort ordena por último movimiento en el page y en el resultado final', async () => {
    await service.findSuppliers({});

    const sql = sqlOf(prisma.$queryRaw.mock.calls[0]);
    expect(sql.match(/ORDER BY .+/g)).toEqual([
      'ORDER BY last_movement_at DESC, supplier_name ASC, supplier_id ASC',
      'ORDER BY last_movement_at DESC, supplier_name ASC, supplier_id ASC',
    ]);
  });

  it('sort=oldest_debt ordena por deuda más antigua (NULLS LAST) en el page y en el resultado final', async () => {
    await service.findSuppliers({ sort: 'oldest_debt' });

    const sql = sqlOf(prisma.$queryRaw.mock.calls[0]);
    expect(sql.match(/ORDER BY .+/g)).toEqual([
      'ORDER BY oldest_pending_date ASC NULLS LAST, supplier_name ASC, supplier_id ASC',
      'ORDER BY oldest_pending_date ASC NULLS LAST, supplier_name ASC, supplier_id ASC',
    ]);
  });

  it('el DTO rechaza un sort desconocido y acepta los válidos', async () => {
    const errorsFor = (sort: string) =>
      validate(plainToInstance(FindPayableSuppliersDto, { sort }));

    expect(await errorsFor('bogus')).toHaveLength(1);
    expect(await errorsFor('recent')).toHaveLength(0);
    expect(await errorsFor('oldest_debt')).toHaveLength(0);
  });
});

describe('AccountsPayableService.findAll: rango de fechas', () => {
  const prisma = {
    accountsPayable: {
      findMany: jest.fn(),
      count: jest.fn(),
      aggregate: jest.fn(),
    },
    paginated: { accountsPayable: { findPage: jest.fn() } },
    $transaction: jest.fn(),
  };
  const service = new AccountsPayableService(
    prisma as unknown as PrismaService,
  );

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.paginated.accountsPayable.findPage.mockResolvedValue(emptyPage);
    prisma.accountsPayable.aggregate.mockResolvedValue({
      _sum: { totalAmount: null, paidAmount: null },
    });
  });

  const dateFilterOf = () =>
    prisma.paginated.accountsPayable.findPage.mock.calls[0][0].where.document
      .date as DateFilter;

  it('incluye una fila fechada exactamente en dateTo y excluye el día siguiente', async () => {
    await service.findAll({ dateFrom: '2026-03-01', dateTo: '2026-03-10' });

    const filter = dateFilterOf();
    expect(matchesDate(filter, '2026-02-28')).toBe(false);
    expect(matchesDate(filter, '2026-03-01')).toBe(true);
    expect(matchesDate(filter, '2026-03-10')).toBe(true);
    expect(matchesDate(filter, '2026-03-11')).toBe(false);
  });

  it('sin fechas no agrega filtro de document', async () => {
    await service.findAll({});

    expect(
      prisma.paginated.accountsPayable.findPage.mock.calls[0][0].where,
    ).toEqual({});
  });

  it('rechaza una fecha de calendario inexistente con el mismo mensaje', async () => {
    await expect(service.findAll({ dateFrom: '2026-02-30' })).rejects.toThrow(
      new BadRequestException('dateFrom no es una fecha válida'),
    );
    await expect(service.findAll({ dateTo: '2026-13-01' })).rejects.toThrow(
      new BadRequestException('dateTo no es una fecha válida'),
    );
    expect(prisma.paginated.accountsPayable.findPage).not.toHaveBeenCalled();
  });

  it('rechaza dateFrom posterior a dateTo', async () => {
    await expect(
      service.findAll({ dateFrom: '2026-03-10', dateTo: '2026-03-01' }),
    ).rejects.toThrow(
      new BadRequestException('dateFrom no puede ser posterior a dateTo'),
    );
  });
});

describe('AccountsPayableService.getSupplierStatement: días de pago', () => {
  const prisma = {
    supplier: { findUnique: jest.fn() },
    accountsPayable: { findMany: jest.fn() },
    supplierCredit: { findMany: jest.fn() },
  };
  const service = new AccountsPayableService(
    prisma as unknown as PrismaService,
  );
  const day = (value: string) => new Date(`${value}T00:00:00.000Z`);

  const payable = (overrides: Record<string, unknown>) => ({
    id: 'p1',
    status: 'paid',
    totalAmount: new Prisma.Decimal(1000),
    paidAmount: new Prisma.Decimal(1000),
    document: { date: day('2026-10-01') },
    creditApplications: [],
    supplierPaymentAllocations: [],
    ...overrides,
  });

  const statementOf = async (row: Record<string, unknown>) => {
    prisma.accountsPayable.findMany.mockResolvedValue([row]);
    const result = await service.getSupplierStatement('s1');
    return result.payables[0] as unknown as {
      lastPaymentDate: Date | null;
      paymentDays: number;
      isPaymentOpen: boolean;
    };
  };

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.supplier.findUnique.mockResolvedValue({
      thirdParty: { id: 's1', name: 'Proveedor' },
    });
    prisma.supplierCredit.findMany.mockResolvedValue([]);
  });

  it('CxP abierta: cuenta los días desde la compra hasta hoy', async () => {
    const row = await statementOf(
      payable({
        status: 'partial',
        paidAmount: new Prisma.Decimal(100),
        document: { date: day('2026-10-01') },
        supplierPaymentAllocations: [
          { supplierPayment: { date: day('2026-10-05') } },
        ],
      }),
    );

    const expected = Math.round(
      (todayInBogota().getTime() - day('2026-10-01').getTime()) / 86_400_000,
    );
    expect(row.isPaymentOpen).toBe(true);
    expect(row.paymentDays).toBe(expected);
  });

  it('CxP pagada: cuenta los días desde la compra hasta el último pago', async () => {
    const row = await statementOf(
      payable({
        supplierPaymentAllocations: [
          { supplierPayment: { date: day('2026-10-11') } },
        ],
      }),
    );

    expect(row.isPaymentOpen).toBe(false);
    expect(row.paymentDays).toBe(10);
    expect(row.lastPaymentDate).toEqual(day('2026-10-11'));
  });

  it('último pago = el más reciente entre egreso y saldo a favor sin egreso; el que tiene egreso no cuenta por appliedAt', async () => {
    const row = await statementOf(
      payable({
        supplierPaymentAllocations: [
          { supplierPayment: { date: day('2026-10-10') } },
        ],
        creditApplications: [
          // 2026-10-13 02:00 UTC = 12-oct 21:00 en Bogotá
          {
            supplierPaymentId: null,
            amount: new Prisma.Decimal(50),
            appliedAt: new Date('2026-10-13T02:00:00.000Z'),
          },
          // con egreso: su fecha posterior no debe contar
          {
            supplierPaymentId: 'e1',
            amount: new Prisma.Decimal(50),
            appliedAt: new Date('2026-10-20T15:00:00.000Z'),
          },
        ],
      }),
    );

    expect(row.lastPaymentDate).toEqual(day('2026-10-12'));
    expect(row.paymentDays).toBe(11);
  });
});

describe('AccountsPayableService: las lecturas ignoran egresos anulados (S13)', () => {
  const prisma = {
    supplier: { findUnique: jest.fn() },
    accountsPayable: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      count: jest.fn(),
      aggregate: jest.fn(),
    },
    supplierCredit: { findMany: jest.fn() },
    paginated: { accountsPayable: { findPage: jest.fn() } },
    $queryRaw: jest.fn(),
    $transaction: jest.fn((queries: unknown[]) => Promise.all(queries)),
  };
  const service = new AccountsPayableService(
    prisma as unknown as PrismaService,
  );

  const activeApplication = {
    OR: [{ supplierPaymentId: null }, { supplierPayment: { voidedAt: null } }],
  };
  const activeAllocation = { supplierPayment: { voidedAt: null } };

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.$transaction.mockImplementation((queries: unknown[]) =>
      Promise.all(queries),
    );
    prisma.accountsPayable.findMany.mockResolvedValue([]);
    prisma.paginated.accountsPayable.findPage.mockResolvedValue(emptyPage);
    prisma.accountsPayable.aggregate.mockResolvedValue({
      _sum: { totalAmount: null, paidAmount: null },
    });
    prisma.supplierCredit.findMany.mockResolvedValue([]);
    prisma.supplier.findUnique.mockResolvedValue({
      id: 's1',
      thirdParty: { id: 's1', name: 'Proveedor' },
    });
  });

  it('creditApplied del listado solo suma saldos a favor de egresos activos', async () => {
    await service.findAll({});

    const include =
      prisma.paginated.accountsPayable.findPage.mock.calls[0][0].include;
    expect(include.creditApplications.where).toEqual(activeApplication);
  });

  it('el historial del detalle no trae abonos ni saldos a favor de egresos anulados', async () => {
    prisma.accountsPayable.findUnique.mockResolvedValue(null);

    await expect(service.findOne('p1')).rejects.toThrow();

    const include = prisma.accountsPayable.findUnique.mock.calls[0][0].include;
    expect(include.creditApplications.where).toEqual(activeApplication);
    expect(include.supplierPaymentAllocations.where).toEqual(activeAllocation);
  });

  it('el estado de cuenta filtra abonos y saldos a favor de egresos anulados', async () => {
    await service.getSupplierStatement('s1');

    const include = prisma.accountsPayable.findMany.mock.calls[0][0].include;
    expect(include.creditApplications.where).toEqual(activeApplication);
    expect(include.supplierPaymentAllocations.where).toEqual(activeAllocation);

    const creditsInclude = prisma.supplierCredit.findMany.mock.calls[0][0]
      .include as { applications: { where: unknown } };
    expect(creditsInclude.applications.where).toEqual(activeApplication);
  });

  it('el último pago por proveedor excluye egresos anulados (voided_at IS NULL)', async () => {
    prisma.$queryRaw
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        { supplier_count: 0, total_amount: '0', paid_amount: '0' },
      ]);

    await service.findSuppliers({});

    const call = prisma.$queryRaw.mock.calls[0];
    const sql = Prisma.sql(
      call[0] as TemplateStringsArray,
      ...call.slice(1),
    ).sql;
    expect(sql).toMatch(
      /JOIN supplier_payment e ON[\s\S]*?WHERE e\.voided_at IS NULL/,
    );
  });
});
