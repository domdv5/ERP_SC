import { BadRequestException } from '@nestjs/common';
import { ElectronicInvoiceService } from './electronic-invoice.service';

describe('ElectronicInvoiceService.retry', () => {
  const invoice = {
    id: 'invoice-1',
    status: 'rejected',
    attempts: 1,
    cufe: 'abc',
    lastResponseCode: '89',
    lastResponseMessage: 'Rechazo',
    lastAttemptAt: new Date(),
  };

  let prisma: any;
  let service: ElectronicInvoiceService;

  const withInvoice = (overrides: object | null) =>
    prisma.electronicInvoice.findUnique.mockResolvedValue(
      overrides && { ...invoice, ...overrides },
    );

  beforeEach(() => {
    prisma = {
      electronicInvoice: {
        findUnique: jest.fn(),
        update: jest.fn(({ data }) => ({ ...invoice, ...data })),
      },
      $queryRaw: jest.fn().mockResolvedValue([{ status: 'confirmed' }]),
      $transaction: jest.fn((run) => run(prisma)),
    };
    service = new ElectronicInvoiceService(prisma, {} as any);
    withInvoice({});
  });

  it('una rechazada vuelve a pendiente, sin el CUFE viejo', async () => {
    const result = await service.retry('document-1');

    expect(prisma.electronicInvoice.update.mock.calls[0][0].data).toEqual({
      status: 'pending',
      cufe: null,
      nextCheckAt: expect.any(Date),
    });
    expect(result).toEqual({
      status: 'pending',
      attempts: 1,
      cufe: null,
      lastResponseMessage: 'Rechazo',
    });
  });

  it('una pendiente solo se adelanta y conserva su CUFE', async () => {
    withInvoice({ status: 'pending', lastResponseCode: '30' });

    await service.retry('document-1');

    expect(prisma.electronicInvoice.update.mock.calls[0][0].data).toEqual({
      nextCheckAt: expect.any(Date),
    });
  });

  it('tras un envío sin respuesta no se repite antes de un minuto', async () => {
    const lastAttemptAt = new Date();
    withInvoice({
      status: 'pending',
      cufe: null,
      lastResponseCode: 'no_answer',
      lastAttemptAt,
    });

    await service.retry('document-1');

    expect(prisma.electronicInvoice.update.mock.calls[0][0].data).toEqual({
      nextCheckAt: new Date(lastAttemptAt.getTime() + 60_000),
    });
  });

  it('una que se está enviando no se toca', async () => {
    withInvoice({ status: 'pending', lastResponseCode: 'sending' });

    await service.retry('document-1');

    expect(prisma.electronicInvoice.update).not.toHaveBeenCalled();
  });

  it.each([
    ['confirmed', { status: 'sent' }, 'ya fue enviada'],
    ['voided', {}, 'venta confirmada'],
    ['confirmed', null, 'no tiene factura'],
  ])('rechaza: venta %s, factura %p', async (status, overrides, message) => {
    prisma.$queryRaw.mockResolvedValue([{ status }]);
    withInvoice(overrides);

    await expect(service.retry('document-1')).rejects.toThrow(
      BadRequestException,
    );
    await expect(service.retry('document-1')).rejects.toThrow(message);
    expect(prisma.electronicInvoice.update).not.toHaveBeenCalled();
  });
});
