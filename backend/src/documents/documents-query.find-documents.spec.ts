import { DocumentStatus, DocumentType } from '@/common/enums';
import type { JwtPayload } from '@/common/types';
import { PrismaService } from '@/prisma/prisma.service';
import { DocumentsQueryService } from './documents-query.service';

describe('DocumentsQueryService.findDocuments: el listado solo trae tipos visibles del rol', () => {
  const prisma = {
    document: { findMany: jest.fn(), count: jest.fn() },
    $transaction: jest.fn((queries: Promise<unknown>[]) =>
      Promise.all(queries),
    ),
  };
  const service = new DocumentsQueryService(prisma as unknown as PrismaService);
  const userWith = (...permissions: string[]) =>
    ({ sub: 'u1', permissions }) as unknown as JwtPayload;

  beforeEach(() => {
    prisma.document.findMany.mockReset().mockResolvedValue([]);
    prisma.document.count.mockReset().mockResolvedValue(0);
  });

  const queriedTypes = () => [
    prisma.document.findMany.mock.calls[0][0].where.type,
    ...prisma.document.count.mock.calls.map(
      ([countArgs]: [{ where: { type: unknown } }]) => countArgs.where.type,
    ),
  ];

  it('un tipo fuera del rol da lista vacía sin error', async () => {
    await expect(
      service.findDocuments(
        { type: DocumentType.CM },
        userWith('document.create.POS'),
      ),
    ).resolves.toMatchObject({ items: [], meta: { total: 0 } });

    expect(prisma.document.count).toHaveBeenCalledTimes(3);
    expect(queriedTypes()).toEqual([
      { in: [] },
      { in: [] },
      { in: [] },
      { in: [] },
    ]);
  });

  it('un tipo que el rol sí ve trae solo ese tipo', async () => {
    await service.findDocuments(
      { type: DocumentType.CM },
      userWith('document.create.CM', 'document.create.POS'),
    );

    expect(queriedTypes()).toEqual([
      { in: [DocumentType.CM] },
      { in: [DocumentType.CM] },
      { in: [DocumentType.CM] },
      { in: [DocumentType.CM] },
    ]);
  });

  it('sin tipo pedido trae todos los tipos del rol', async () => {
    await service.findDocuments({}, userWith('document.create.CM'));

    expect(queriedTypes()).toEqual([
      { in: [DocumentType.CM] },
      { in: [DocumentType.CM] },
      { in: [DocumentType.CM] },
      { in: [DocumentType.CM] },
    ]);
  });

  it('el filtro de factura solo trae confirmadas y no pisa el estado pedido', async () => {
    await service.findDocuments(
      { invoiceState: 'rejected', status: DocumentStatus.voided },
      userWith('document.create.POSO'),
    );

    expect(prisma.document.findMany.mock.calls[0][0].where).toMatchObject({
      status: 'voided',
      electronicInvoice: { status: 'rejected' },
      AND: [{ status: 'confirmed' }],
    });
  });

  it('una venta anulada no muestra su factura y una confirmada sí', async () => {
    const sale = {
      type: DocumentType.POSO,
      derivedDocuments: [],
      electronicInvoice: {
        status: 'rejected',
        lastResponseMessage: 'Falta la ciudad',
      },
    };
    prisma.document.findMany.mockResolvedValue([
      { ...sale, status: DocumentStatus.confirmed },
      { ...sale, status: DocumentStatus.voided },
    ]);

    const { items } = await service.findDocuments(
      {},
      userWith('document.create.POSO'),
    );

    expect(items.map((item) => item.electronicInvoice)).toEqual([
      { state: 'rejected', message: 'Falta la ciudad', canRetry: true },
      null,
    ]);
  });
});
