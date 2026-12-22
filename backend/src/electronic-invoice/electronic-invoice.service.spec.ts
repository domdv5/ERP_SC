import { ElectronicInvoiceService } from './electronic-invoice.service';

describe('ElectronicInvoiceService.process', () => {
  const invoice = {
    id: 'invoice-1',
    documentId: 'document-1',
    status: 'pending',
    attempts: 0,
    cufe: null as string | null,
    lastResponseCode: null as string | null,
    lastAttemptAt: null as Date | null,
  };

  let prisma: any;
  let britek: any;
  let service: ElectronicInvoiceService;

  beforeEach(() => {
    prisma = {
      electronicInvoice: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findUniqueOrThrow: jest.fn().mockResolvedValue({ ...invoice }),
        update: jest.fn(),
      },
      document: {
        findUniqueOrThrow: jest.fn().mockResolvedValue({
          number: '005002',
          notes: null,
          total: { toFixed: () => '0.00' },
          thirdParty: {
            name: 'Cliente',
            documentType: 'CC',
            documentNumber: '1',
            personType: 'natural',
          },
          customerBranch: null,
          documentItems: [],
        }),
      },
      $queryRaw: jest.fn().mockResolvedValue([{ status: 'confirmed' }]),
      $transaction: jest.fn((run) => run(prisma)),
    };
    britek = {
      register: jest
        .fn()
        .mockResolvedValue({ kind: 'registered', cufe: 'abc' }),
      consult: jest.fn().mockResolvedValue({ code: '00', message: 'ok' }),
    };
    service = new ElectronicInvoiceService(prisma, britek);
  });

  const events = () => [
    ...prisma.electronicInvoice.update.mock.calls.map(([args]) => args.data),
  ];

  it('anota el intento antes de llamar a Britek', async () => {
    britek.register.mockImplementation(() => {
      expect(events()).toEqual([
        expect.objectContaining({
          attempts: { increment: 1 },
          lastResponseCode: 'sending',
        }),
      ]);
      return Promise.resolve({ kind: 'registered', cufe: 'abc' });
    });

    await service.process('invoice-1');

    expect(britek.register).toHaveBeenCalledTimes(1);
    expect(events()[1]).toMatchObject({ cufe: 'abc' });
  });

  it('no envía una venta anulada y deja de mirarla', async () => {
    prisma.$queryRaw.mockResolvedValue([{ status: 'voided' }]);

    await service.process('invoice-1');

    expect(britek.register).not.toHaveBeenCalled();
    expect(events()).toEqual([{ nextCheckAt: null }]);
  });

  it('no envía si un reintento movió la factura mientras la preparaba', async () => {
    prisma.electronicInvoice.updateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });

    await service.process('invoice-1');

    expect(britek.register).not.toHaveBeenCalled();
    expect(events()).toEqual([]);
  });

  it('con CUFE solo consulta', async () => {
    prisma.electronicInvoice.findUniqueOrThrow.mockResolvedValue({
      ...invoice,
      cufe: 'abc',
      attempts: 1,
      lastAttemptAt: new Date(),
    });

    await service.process('invoice-1');

    expect(britek.register).not.toHaveBeenCalled();
    expect(britek.consult).toHaveBeenCalledWith('abc');
    expect(prisma.electronicInvoice.updateMany).toHaveBeenLastCalledWith({
      where: { id: 'invoice-1', cufe: 'abc', status: 'pending' },
      data: expect.objectContaining({ status: 'sent' }),
    });
  });

  it('no procesa una factura que otro ya tomó', async () => {
    prisma.electronicInvoice.updateMany.mockResolvedValue({ count: 0 });

    await service.process('invoice-1');

    expect(britek.register).not.toHaveBeenCalled();
    expect(britek.consult).not.toHaveBeenCalled();
  });

  it('recuerda el envío sin respuesta aunque el repetido se registre', async () => {
    prisma.electronicInvoice.findUniqueOrThrow.mockResolvedValue({
      ...invoice,
      attempts: 1,
      lastResponseCode: 'sending',
    });

    await service.process('invoice-1');

    expect(events()[1]).toMatchObject({
      cufe: 'abc',
      hasUnansweredSend: true,
    });
  });

  it.each(['refused', 'registered'] as const)(
    'con un envío anterior sin respuesta, %s no borra la duda',
    async (kind) => {
      prisma.electronicInvoice.findUniqueOrThrow.mockResolvedValue({
        ...invoice,
        attempts: 1,
        lastResponseCode: 'no_answer',
        hasUnansweredSend: true,
      });
      britek.register.mockResolvedValue({ kind, cufe: 'abc', message: 'no' });

      await service.process('invoice-1');

      expect(events()[1].status).toBeUndefined();
      expect(events()[1].hasUnansweredSend).not.toBe(false);
    },
  );

  it('tras un envío que quedó en el aire, un false no la rechaza', async () => {
    prisma.electronicInvoice.findUniqueOrThrow.mockResolvedValue({
      ...invoice,
      attempts: 1,
      lastResponseCode: 'sending',
    });
    britek.register.mockResolvedValue({ kind: 'refused', message: 'clave' });

    await service.process('invoice-1');

    expect(events()[1].status).toBeUndefined();
  });
});
