import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@/prisma/prisma.service';
import type { JwtPayload } from '@/common/types';
import {
  CUSTOMER_PAYMENT_DETAIL_INCLUDE,
  CustomerPaymentsService,
} from './customer-payments.service';
import { CreateCustomerPaymentDto } from './dto/create-customer-payment.dto';

const CLIENT = 'c1';
const BRANCH_A = 'branch-a';
const BRANCH_B = 'branch-b';
const user = { sub: 'u1' } as JwtPayload;

const receivable = (id: string, branchId: string | null, total = 100) => ({
  id,
  clientId: CLIENT,
  status: 'pending',
  totalAmount: new Prisma.Decimal(total),
  paidAmount: new Prisma.Decimal(0),
  document: { number: `F-${id}`, customerBranchId: branchId },
});

const buildDto = (
  receivableId: string,
  customerBranchId?: string,
): CreateCustomerPaymentDto => ({
  clientId: CLIENT,
  customerBranchId,
  idempotencyKey: 'key',
  receivables: [{ accountReceivableId: receivableId, amount: 100 }],
  payments: [{ method: 'efectivo_oficina', amount: 100 }],
});

describe('CustomerPaymentsService', () => {
  const tx = {
    customer: { findUnique: jest.fn() },
    $queryRaw: jest.fn(),
    customerPayment: {
      findUnique: jest.fn(),
      create: jest.fn(),
      findUniqueOrThrow: jest.fn(),
    },
    accountsReceivable: { findMany: jest.fn(), update: jest.fn() },
    customerBranch: { findFirst: jest.fn() },
    customerPaymentMethod: { createMany: jest.fn() },
    customerPaymentAllocation: { create: jest.fn() },
    customerCredit: { findMany: jest.fn(), update: jest.fn() },
    customerCreditApplication: { create: jest.fn() },
  };
  const prisma = {
    customerPayment: { findUnique: jest.fn() },
    paginated: { customerPayment: { findPage: jest.fn() } },
    accountsReceivable: { findMany: jest.fn() },
    customerCredit: { findMany: jest.fn() },
    $transaction: jest.fn(),
  };
  const sequence = { next: jest.fn() };
  const service = new CustomerPaymentsService(
    prisma as unknown as PrismaService,
    sequence,
  );

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.customerPayment.findUnique.mockResolvedValue(null);
    prisma.$transaction.mockImplementation((fn: (t: typeof tx) => unknown) =>
      fn(tx),
    );
    tx.customer.findUnique.mockResolvedValue({
      id: CLIENT,
      thirdParty: { isCustomer: true },
    });
    tx.$queryRaw.mockResolvedValue([]);
    tx.customerPayment.findUnique.mockResolvedValue(null);
    tx.customerPayment.create.mockResolvedValue({ id: 'r1' });
    tx.customerPayment.findUniqueOrThrow.mockResolvedValue({ id: 'r1' });
    tx.customerBranch.findFirst.mockResolvedValue({ id: BRANCH_A });
    sequence.next.mockResolvedValue('000001');
  });

  const mockReceivable = (branchId: string | null) =>
    tx.accountsReceivable.findMany.mockResolvedValue([
      receivable('ar1', branchId),
    ]);

  describe('create — sucursal', () => {
    it('rechaza recibo sin sucursal si la CxC tiene sucursal', async () => {
      mockReceivable(BRANCH_A);
      await expect(service.create(buildDto('ar1'), user)).rejects.toThrow(
        BadRequestException,
      );
      expect(tx.customerPayment.create).not.toHaveBeenCalled();
    });

    it('rechaza una CxC de otra sucursal', async () => {
      mockReceivable(BRANCH_B);
      await expect(
        service.create(buildDto('ar1', BRANCH_A), user),
      ).rejects.toThrow('no pertenece a la sucursal seleccionada');
    });

    it('rechaza una sucursal de otro cliente', async () => {
      mockReceivable(BRANCH_A);
      tx.customerBranch.findFirst.mockResolvedValue(null);
      await expect(
        service.create(buildDto('ar1', BRANCH_A), user),
      ).rejects.toThrow('La sucursal no pertenece al cliente');
    });

    it('acepta recibo sin sucursal para una CxC sin sucursal', async () => {
      mockReceivable(null);
      await service.create(buildDto('ar1'), user);
      expect(tx.customerPayment.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ customerBranchId: null }),
      });
    });

    it('guarda customerBranchId cuando coincide con la CxC', async () => {
      mockReceivable(BRANCH_A);
      await service.create(buildDto('ar1', BRANCH_A), user);
      expect(tx.customerPayment.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ customerBranchId: BRANCH_A }),
      });
    });

    it('idempotencia: misma clave con otra sucursal es 409', async () => {
      prisma.customerPayment.findUnique.mockResolvedValue({
        clientId: CLIENT,
        customerBranchId: BRANCH_B,
        total: new Prisma.Decimal(100),
        discountAmount: new Prisma.Decimal(0),
        discountReason: null,
        allocations: [
          { accountReceivableId: 'ar1', amount: new Prisma.Decimal(100) },
        ],
        creditApplications: [],
      });
      await expect(
        service.create(buildDto('ar1', BRANCH_A), user),
      ).rejects.toThrow('clave de idempotencia');
    });
  });

  describe('create — descuento', () => {
    const discountDto = (
      lines: { id: string; amount: number }[],
      payments: number[],
      discount: { reason: string; amount: number },
    ): CreateCustomerPaymentDto =>
      ({
        clientId: CLIENT,
        idempotencyKey: 'key',
        receivables: lines.map((l) => ({
          accountReceivableId: l.id,
          amount: l.amount,
        })),
        payments: payments.map((amount) => ({
          method: 'efectivo_oficina',
          amount,
        })),
        discount,
      }) as CreateCustomerPaymentDto;

    const expectNothingSaved = () => {
      expect(tx.customerPayment.create).not.toHaveBeenCalled();
      expect(tx.accountsReceivable.update).not.toHaveBeenCalled();
    };

    it('salda la factura con pagos + descuento y guarda la trazabilidad', async () => {
      mockReceivable(null);
      await service.create(
        discountDto([{ id: 'ar1', amount: 100 }], [90], {
          reason: 'oferta',
          amount: 10,
        }),
        user,
      );
      expect(tx.customerPayment.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          total: 90,
          discountAmount: 10,
          discountReason: 'oferta',
          debtBeforeReceipt: 100,
        }),
      });
      expect(tx.customerPaymentAllocation.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ amount: 100, discountAmount: 10 }),
      });
      expect(tx.accountsReceivable.update).toHaveBeenCalledWith({
        where: { id: 'ar1' },
        data: { paidAmount: 100, status: 'paid' },
      });
    });

    it('rechaza descuento con un abono parcial', async () => {
      mockReceivable(null);
      await expect(
        service.create(
          discountDto([{ id: 'ar1', amount: 60 }], [50], {
            reason: 'oferta',
            amount: 10,
          }),
          user,
        ),
      ).rejects.toThrow(
        'El descuento solo aplica si se pagan las facturas completas',
      );
      expectNothingSaved();
    });

    it('rechaza si pagos + descuento no cuadran con los abonos', async () => {
      mockReceivable(null);
      await expect(
        service.create(
          discountDto([{ id: 'ar1', amount: 100 }], [95], {
            reason: 'oferta',
            amount: 10,
          }),
          user,
        ),
      ).rejects.toThrow(
        'El recibo de caja no cuadra: la suma de los abonos debe ser igual a las formas de pago más el descuento',
      );
      expectNothingSaved();
    });

    it('rechaza cubrir el 100% con un motivo distinto a castigo o extravío', async () => {
      mockReceivable(null);
      await expect(
        service.create(
          discountDto([{ id: 'ar1', amount: 100 }], [], {
            reason: 'oferta',
            amount: 100,
          }),
          user,
        ),
      ).rejects.toThrow(
        'Solo Castigo de Cartera o Mercancía Extraviada pueden cubrir el total de la deuda',
      );
      expectNothingSaved();
    });

    it.each(['castigo_cartera', 'mercancia_extraviada'])(
      'acepta cubrir el 100%% sin pagos con %s',
      async (reason) => {
        mockReceivable(null);
        await service.create(
          discountDto([{ id: 'ar1', amount: 100 }], [], {
            reason,
            amount: 100,
          }),
          user,
        );
        expect(tx.customerPayment.create).toHaveBeenCalledWith({
          data: expect.objectContaining({
            total: 0,
            discountAmount: 100,
            discountReason: reason,
          }),
        });
        expect(tx.customerPaymentMethod.createMany).not.toHaveBeenCalled();
        expect(tx.accountsReceivable.update).toHaveBeenCalledWith({
          where: { id: 'ar1' },
          data: { paidAmount: 100, status: 'paid' },
        });
      },
    );

    it('reparte el descuento proporcional al abono de cada factura', async () => {
      tx.accountsReceivable.findMany.mockResolvedValue([
        receivable('ar1', null, 100),
        receivable('ar2', null, 50),
      ]);
      await service.create(
        discountDto(
          [
            { id: 'ar1', amount: 100 },
            { id: 'ar2', amount: 50 },
          ],
          [140],
          { reason: 'promocion', amount: 10 },
        ),
        user,
      );
      expect(tx.customerPaymentAllocation.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          accountReceivableId: 'ar1',
          discountAmount: 6.67,
        }),
      });
      expect(tx.customerPaymentAllocation.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          accountReceivableId: 'ar2',
          discountAmount: 3.33,
        }),
      });
      expect(tx.customerPayment.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ debtBeforeReceipt: 150 }),
      });
    });

    it('sin descuento: guarda descuento 0 y la deuda antes del recibo', async () => {
      mockReceivable(null);
      await service.create(buildDto('ar1'), user);
      expect(tx.customerPayment.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          total: 100,
          discountAmount: 0,
          discountReason: null,
          debtBeforeReceipt: 100,
        }),
      });
    });

    it('sin descuento sigue exigiendo que los pagos cuadren con los abonos', async () => {
      mockReceivable(null);
      await expect(
        service.create(
          {
            ...buildDto('ar1'),
            payments: [],
          },
          user,
        ),
      ).rejects.toThrow('El recibo de caja no cuadra');
      expectNothingSaved();
    });

    it('idempotencia: misma clave con otro descuento es 409', async () => {
      prisma.customerPayment.findUnique.mockResolvedValue({
        clientId: CLIENT,
        customerBranchId: null,
        total: new Prisma.Decimal(90),
        discountAmount: new Prisma.Decimal(5),
        discountReason: 'oferta',
        allocations: [
          { accountReceivableId: 'ar1', amount: new Prisma.Decimal(100) },
        ],
        creditApplications: [],
      });
      await expect(
        service.create(
          discountDto([{ id: 'ar1', amount: 100 }], [90], {
            reason: 'oferta',
            amount: 10,
          }),
          user,
        ),
      ).rejects.toThrow('clave de idempotencia');
    });
  });

  describe('create — saldos a favor', () => {
    const credit = (overrides: object = {}) => ({
      id: 'cc1',
      customerId: CLIENT,
      usableIn: 'administracion',
      status: 'available',
      customerBranchId: null,
      balance: new Prisma.Decimal(50),
      createdAt: new Date('2026-01-01'),
      ...overrides,
    });

    const dtoWith = (
      payments: number[],
      credits: { customerCreditId: string; amount: number }[],
    ): CreateCustomerPaymentDto => ({
      clientId: CLIENT,
      idempotencyKey: 'key',
      receivables: [{ accountReceivableId: 'ar1', amount: 100 }],
      payments: payments.map((amount) => ({
        method: 'efectivo_oficina',
        amount,
      })),
      credits,
    });

    const expectNothingSaved = () => {
      expect(tx.customerPayment.create).not.toHaveBeenCalled();
      expect(tx.customerCredit.update).not.toHaveBeenCalled();
      expect(tx.accountsReceivable.update).not.toHaveBeenCalled();
    };

    beforeEach(() => mockReceivable(null));

    it('usa el saldo a favor completo como pago y queda usado', async () => {
      tx.customerCredit.findMany.mockResolvedValue([
        credit({ balance: new Prisma.Decimal(30) }),
      ]);
      await service.create(
        dtoWith([70], [{ customerCreditId: 'cc1', amount: 30 }]),
        user,
      );
      expect(tx.customerPayment.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ total: 70 }),
      });
      expect(tx.customerCreditApplication.create).toHaveBeenCalledWith({
        data: {
          customerCreditId: 'cc1',
          customerPaymentId: 'r1',
          accountReceivableId: 'ar1',
          amount: 30,
        },
      });
      expect(tx.customerCredit.update).toHaveBeenCalledWith({
        where: { id: 'cc1' },
        data: { balance: 0, status: 'used' },
      });
      expect(tx.accountsReceivable.update).toHaveBeenCalledWith({
        where: { id: 'ar1' },
        data: { paidAmount: 100, status: 'paid' },
      });
    });

    it('el saldo a favor puede cubrir todo sin formas de pago y queda usado', async () => {
      tx.customerCredit.findMany.mockResolvedValue([
        credit({ balance: new Prisma.Decimal(100) }),
      ]);
      await service.create(
        dtoWith([], [{ customerCreditId: 'cc1', amount: 100 }]),
        user,
      );
      expect(tx.customerPayment.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ total: 0 }),
      });
      expect(tx.customerCredit.update).toHaveBeenCalledWith({
        where: { id: 'cc1' },
        data: { balance: 0, status: 'used' },
      });
    });

    it('rechaza un saldo a favor de otra sucursal', async () => {
      tx.customerCredit.findMany.mockResolvedValue([
        credit({ customerBranchId: BRANCH_A }),
      ]);
      await expect(
        service.create(
          dtoWith([70], [{ customerCreditId: 'cc1', amount: 30 }]),
          user,
        ),
      ).rejects.toThrow(
        'El saldo a favor pertenece a otra sucursal: solo se aplica a facturas de su sucursal',
      );
      expectNothingSaved();
    });

    it('rechaza un saldo de administración que viene de una devolución de otra sucursal', async () => {
      tx.customerCredit.findMany.mockResolvedValue([
        credit({ kind: 'devolucion', customerBranchId: BRANCH_A }),
      ]);
      await expect(
        service.create(
          dtoWith([70], [{ customerCreditId: 'cc1', amount: 30 }]),
          user,
        ),
      ).rejects.toThrow(
        'El saldo a favor pertenece a otra sucursal: solo se aplica a facturas de su sucursal',
      );
      expectNothingSaved();
    });

    it('rechaza un saldo de facturación', async () => {
      tx.customerCredit.findMany.mockResolvedValue([
        credit({ usableIn: 'facturacion' }),
      ]);
      await expect(
        service.create(
          dtoWith([70], [{ customerCreditId: 'cc1', amount: 30 }]),
          user,
        ),
      ).rejects.toThrow(
        'Este saldo a favor es de facturación: solo se usa en una venta',
      );
      expectNothingSaved();
    });

    it('rechaza un saldo a favor de otro cliente', async () => {
      tx.customerCredit.findMany.mockResolvedValue([
        credit({ customerId: 'otro' }),
      ]);
      await expect(
        service.create(
          dtoWith([70], [{ customerCreditId: 'cc1', amount: 30 }]),
          user,
        ),
      ).rejects.toThrow('El saldo a favor no pertenece a este cliente');
      expectNothingSaved();
    });

    it.each(['used', 'voided'])(
      'rechaza un saldo a favor %s',
      async (status) => {
        tx.customerCredit.findMany.mockResolvedValue([credit({ status })]);
        await expect(
          service.create(
            dtoWith([70], [{ customerCreditId: 'cc1', amount: 30 }]),
            user,
          ),
        ).rejects.toThrow('El saldo a favor ya no está disponible');
        expectNothingSaved();
      },
    );

    it('rechaza usar más que el saldo del saldo a favor', async () => {
      tx.customerCredit.findMany.mockResolvedValue([credit()]);
      await expect(
        service.create(
          dtoWith([40], [{ customerCreditId: 'cc1', amount: 60 }]),
          user,
        ),
      ).rejects.toThrow(
        'El saldo a favor se usa completo o no se usa. Saldo disponible: 50.00',
      );
      expectNothingSaved();
    });

    it('rechaza usar solo una parte del saldo a favor', async () => {
      tx.customerCredit.findMany.mockResolvedValue([credit()]);
      await expect(
        service.create(
          dtoWith([70], [{ customerCreditId: 'cc1', amount: 30 }]),
          user,
        ),
      ).rejects.toThrow(
        'El saldo a favor se usa completo o no se usa. Saldo disponible: 50.00',
      );
      expectNothingSaved();
    });

    it('rechaza si pagos + saldos a favor no cuadran con los abonos', async () => {
      tx.customerCredit.findMany.mockResolvedValue([
        credit({ balance: new Prisma.Decimal(30) }),
      ]);
      await expect(
        service.create(
          dtoWith([80], [{ customerCreditId: 'cc1', amount: 30 }]),
          user,
        ),
      ).rejects.toThrow('El recibo de caja no cuadra');
      expectNothingSaved();
    });

    it('idempotencia: misma clave con otros saldos a favor es 409', async () => {
      prisma.customerPayment.findUnique.mockResolvedValue({
        clientId: CLIENT,
        customerBranchId: null,
        total: new Prisma.Decimal(70),
        discountAmount: new Prisma.Decimal(0),
        discountReason: null,
        allocations: [
          { accountReceivableId: 'ar1', amount: new Prisma.Decimal(100) },
        ],
        creditApplications: [
          { customerCreditId: 'cc1', amount: new Prisma.Decimal(20) },
        ],
      });
      await expect(
        service.create(
          dtoWith([70], [{ customerCreditId: 'cc1', amount: 30 }]),
          user,
        ),
      ).rejects.toThrow('clave de idempotencia');
    });
  });

  describe('create — reparto del saldo a favor por CxC', () => {
    const credit = (id: string, balance: number, createdAt: string) => ({
      id,
      customerId: CLIENT,
      usableIn: 'administracion',
      status: 'available',
      customerBranchId: null,
      balance: new Prisma.Decimal(balance),
      createdAt: new Date(createdAt),
    });

    const splitDto = (
      payments: number[],
      credits: { customerCreditId: string; amount: number }[],
      discount?: { reason: string; amount: number },
    ): CreateCustomerPaymentDto =>
      ({
        clientId: CLIENT,
        idempotencyKey: 'key',
        receivables: [
          { accountReceivableId: 'ar1', amount: 100 },
          { accountReceivableId: 'ar2', amount: 50 },
        ],
        payments: payments.map((amount) => ({
          method: 'efectivo_oficina',
          amount,
        })),
        credits,
        discount,
      }) as CreateCustomerPaymentDto;

    const application = (
      customerCreditId: string,
      accountReceivableId: string,
      amount: number,
    ) => ({
      data: {
        customerCreditId,
        customerPaymentId: 'r1',
        accountReceivableId,
        amount,
      },
    });

    const allocation = (
      accountReceivableId: string,
      fields: Record<string, number>,
    ) => ({
      data: expect.objectContaining({ accountReceivableId, ...fields }),
    });

    beforeEach(() => {
      tx.accountsReceivable.findMany.mockResolvedValue([
        receivable('ar1', null, 100),
        receivable('ar2', null, 50),
      ]);
    });

    it('un saldo cubre la CxC más antigua completa y el resto pasa a la siguiente', async () => {
      tx.customerCredit.findMany.mockResolvedValue([
        credit('cc1', 120, '2026-01-01'),
      ]);
      await service.create(
        splitDto([30], [{ customerCreditId: 'cc1', amount: 120 }]),
        user,
      );
      expect(tx.customerCreditApplication.create.mock.calls).toEqual([
        [application('cc1', 'ar1', 100)],
        [application('cc1', 'ar2', 20)],
      ]);
      expect(tx.customerPaymentAllocation.create).toHaveBeenCalledWith(
        allocation('ar1', { amount: 100, creditAmount: 100 }),
      );
      expect(tx.customerPaymentAllocation.create).toHaveBeenCalledWith(
        allocation('ar2', { amount: 50, creditAmount: 20 }),
      );
    });

    it('CxC con la misma fecha de creación se desempatan por id para que el reparto sea siempre igual', async () => {
      tx.customerCredit.findMany.mockResolvedValue([
        credit('cc1', 120, '2026-01-01'),
      ]);
      await service.create(
        splitDto([30], [{ customerCreditId: 'cc1', amount: 120 }]),
        user,
      );
      expect(tx.accountsReceivable.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        }),
      );
    });

    it('dos saldos consumen el más antiguo primero aunque lleguen desordenados', async () => {
      tx.customerCredit.findMany.mockResolvedValue([
        credit('ccNew', 60, '2026-02-01'),
        credit('ccOld', 70, '2026-01-01'),
      ]);
      await service.create(
        splitDto(
          [20],
          [
            { customerCreditId: 'ccNew', amount: 60 },
            { customerCreditId: 'ccOld', amount: 70 },
          ],
        ),
        user,
      );
      expect(tx.customerCreditApplication.create.mock.calls).toEqual([
        [application('ccOld', 'ar1', 70)],
        [application('ccNew', 'ar1', 30)],
        [application('ccNew', 'ar2', 30)],
      ]);
      expect(tx.customerPaymentAllocation.create).toHaveBeenCalledWith(
        allocation('ar1', { creditAmount: 100 }),
      );
      expect(tx.customerPaymentAllocation.create).toHaveBeenCalledWith(
        allocation('ar2', { creditAmount: 30 }),
      );
    });

    it('con descuento, el saldo solo cubre lo que queda tras el descuento de cada CxC', async () => {
      tx.customerCredit.findMany.mockResolvedValue([
        credit('cc1', 60, '2026-01-01'),
        credit('cc2', 40, '2026-02-01'),
      ]);
      await service.create(
        splitDto(
          [35],
          [
            { customerCreditId: 'cc1', amount: 60 },
            { customerCreditId: 'cc2', amount: 40 },
          ],
          { reason: 'promocion', amount: 15 },
        ),
        user,
      );
      expect(tx.customerCreditApplication.create.mock.calls).toEqual([
        [application('cc1', 'ar1', 60)],
        [application('cc2', 'ar1', 30)],
        [application('cc2', 'ar2', 10)],
      ]);
      // ar1: 0 dinero + 90 saldo + 10 descuento; ar2: 35 dinero + 10 saldo + 5 descuento
      expect(tx.customerPaymentAllocation.create).toHaveBeenCalledWith(
        allocation('ar1', {
          amount: 100,
          discountAmount: 10,
          creditAmount: 90,
        }),
      );
      expect(tx.customerPaymentAllocation.create).toHaveBeenCalledWith(
        allocation('ar2', { amount: 50, discountAmount: 5, creditAmount: 10 }),
      );
    });

    it('sin saldos a favor guarda creditAmount 0 y no crea aplicaciones', async () => {
      await service.create(splitDto([150], []), user);
      expect(tx.customerCreditApplication.create).not.toHaveBeenCalled();
      expect(tx.customerPaymentAllocation.create).toHaveBeenCalledWith(
        allocation('ar1', { creditAmount: 0 }),
      );
      expect(tx.customerPaymentAllocation.create).toHaveBeenCalledWith(
        allocation('ar2', { creditAmount: 0 }),
      );
    });

    it('idempotencia: reintento igual con un saldo repartido en 2 CxC devuelve el recibo guardado', async () => {
      const existing = {
        id: 'rc1',
        clientId: CLIENT,
        customerBranchId: null,
        total: new Prisma.Decimal(30),
        discountAmount: new Prisma.Decimal(0),
        discountReason: null,
        allocations: [
          { accountReceivableId: 'ar1', amount: new Prisma.Decimal(100) },
          { accountReceivableId: 'ar2', amount: new Prisma.Decimal(50) },
        ],
        creditApplications: [
          { customerCreditId: 'cc1', amount: new Prisma.Decimal(100) },
          { customerCreditId: 'cc1', amount: new Prisma.Decimal(20) },
        ],
      };
      prisma.customerPayment.findUnique.mockResolvedValue(existing);

      await expect(
        service.create(
          splitDto([30], [{ customerCreditId: 'cc1', amount: 120 }]),
          user,
        ),
      ).resolves.toMatchObject({ id: 'rc1' });
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it('calcula dinero recibido, saldo a favor (Σ aplicaciones) y descuento', async () => {
      prisma.paginated.customerPayment.findPage.mockResolvedValue({
        items: [
          {
            id: 'r1',
            total: new Prisma.Decimal(55),
            discountAmount: new Prisma.Decimal(5),
            creditApplications: [
              { amount: new Prisma.Decimal(30.1) },
              { amount: new Prisma.Decimal(9.9) },
            ],
          },
        ],
        meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      });
      const result = await service.findAll({});
      expect(result.items[0]).toMatchObject({
        cashTotal: new Prisma.Decimal(55),
        creditTotal: new Prisma.Decimal(40),
        discountAmount: new Prisma.Decimal(5),
      });
      expect(result.items[0]).not.toHaveProperty('creditApplications');
    });
  });

  describe('findOne', () => {
    it('en un recibo viejo creditAmount sigue null (no se convierte en 0)', async () => {
      prisma.customerPayment.findUnique.mockResolvedValue({
        id: 'r1',
        allocations: [{ id: 'a1', creditAmount: null }],
      });
      const result = await service.findOne('r1');
      expect(result.allocations[0].creditAmount).toBeNull();
    });
  });

  describe('detalle — crédito aplicado', () => {
    it('el detalle pide el número del saldo a favor aplicado', () => {
      expect(
        CUSTOMER_PAYMENT_DETAIL_INCLUDE.creditApplications.select.customerCredit
          .select.number,
      ).toBe(true);
    });
  });

  describe('findOpenItems', () => {
    const whereOf = () =>
      (
        prisma.accountsReceivable.findMany.mock.calls[0] as [
          { where: Prisma.AccountsReceivableWhereInput },
        ]
      )[0].where;

    const creditWhereOf = () =>
      (
        prisma.customerCredit.findMany.mock.calls[0] as [
          { where: Prisma.CustomerCreditWhereInput },
        ]
      )[0].where;

    beforeEach(() => {
      prisma.accountsReceivable.findMany.mockResolvedValue([]);
      prisma.customerCredit.findMany.mockResolvedValue([]);
    });

    it('trae solo saldos de administración disponibles de la sucursal indicada', async () => {
      await service.findOpenItems(CLIENT, BRANCH_A);
      expect(creditWhereOf()).toEqual({
        customerId: CLIENT,
        usableIn: 'administracion',
        status: 'available',
        customerBranchId: BRANCH_A,
      });
    });

    it('trae la devolución de administración de la sucursal con su origen y fecha de la DVV', async () => {
      const dvvDate = new Date('2026-11-01');
      prisma.customerCredit.findMany.mockResolvedValue([
        {
          id: 'cc1',
          amount: new Prisma.Decimal(50),
          balance: new Prisma.Decimal(50),
          date: null,
          createdAt: new Date('2026-11-02'),
          kind: 'devolucion',
          usableIn: 'administracion',
          customerBranchId: BRANCH_A,
          sourceDocument: {
            id: 'd1',
            type: 'DVV',
            number: '000001',
            date: dvvDate,
          },
        },
      ]);
      const { credits } = await service.findOpenItems(CLIENT, BRANCH_A);
      expect(credits).toHaveLength(1);
      expect(credits[0]).toEqual(
        expect.objectContaining({ kind: 'devolucion', date: dvvDate }),
      );
      expect(credits[0]).not.toHaveProperty('createdAt');
    });

    it('el excedente trae su número EXC en saldos abiertos', async () => {
      prisma.customerCredit.findMany.mockResolvedValue([
        {
          id: 'cc1',
          amount: new Prisma.Decimal(50),
          balance: new Prisma.Decimal(50),
          date: new Date('2026-11-01'),
          createdAt: new Date('2026-11-02'),
          kind: 'excedente',
          number: '000012',
          usableIn: 'administracion',
          customerBranchId: null,
          sourceDocument: null,
        },
      ]);
      const { credits } = await service.findOpenItems(CLIENT);
      expect(credits[0].number).toBe('000012');
      const call = prisma.customerCredit.findMany.mock.calls[0] as [
        { select: { number?: boolean } },
      ];
      expect(call[0].select.number).toBe(true);
    });

    it('no pide saldos de facturación', async () => {
      await service.findOpenItems(CLIENT, BRANCH_A);
      expect(creditWhereOf().usableIn).toBe('administracion');
    });

    it('"none" trae los saldos a favor sin sucursal', async () => {
      await service.findOpenItems(CLIENT, 'none');
      expect(creditWhereOf()).toEqual(
        expect.objectContaining({ customerBranchId: null }),
      );
    });

    it('sin parámetro no filtra por sucursal', async () => {
      await service.findOpenItems(CLIENT);
      expect(whereOf()).not.toHaveProperty('document');
    });

    it('filtra por la sucursal indicada', async () => {
      await service.findOpenItems(CLIENT, BRANCH_A);
      expect(whereOf().document).toEqual({ customerBranchId: BRANCH_A });
    });

    it('"none" filtra las CxC sin sucursal', async () => {
      await service.findOpenItems(CLIENT, 'none');
      expect(whereOf().document).toEqual({ customerBranchId: null });
    });
  });
});
