import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DocumentStatus, DocumentType } from '@/common/enums';
import type { JwtPayload } from '@/common/types';
import { PrismaService } from '@/prisma/prisma.service';
import { DocumentsService } from './documents.service';
import { DocumentsQueryService } from './documents-query.service';
import { DocumentEffectsRegistry } from './strategies/document-effects.registry';
import { PosoEffectStrategy } from './strategies/poso-effect.strategy';

const user = {
  sub: 'u1',
  permissions: Object.values(DocumentType).map(
    (type) => `document.create.${type}`,
  ),
} as unknown as JwtPayload;

const makeDraft = (type: DocumentType, number: string, paid = 119000) => ({
  id: 'doc-1',
  type,
  number,
  status: DocumentStatus.draft,
  thirdPartyId: 'c1',
  customerBranchId: null,
  sourceDocumentId: null,
  total: new Prisma.Decimal(119000),
  payments: [{ method: 'efectivo_almacen', amount: paid }],
  documentItems: [
    {
      productId: 'p1',
      quantity: 1,
      unitPrice: new Prisma.Decimal(119000),
      product: { code: 'PRD-1', minSalePrice: 0 },
    },
  ],
});

describe('DocumentsService: consecutivo de la factura de venta (POSO)', () => {
  const tx = {
    document: {
      create: jest.fn(),
      updateMany: jest.fn(),
      update: jest.fn(),
      findUniqueOrThrow: jest.fn(),
    },
    electronicInvoice: { create: jest.fn() },
  };
  const prisma = {
    document: { findUnique: jest.fn() },
    customerBranch: { findMany: jest.fn() },
    warehouse: { findFirst: jest.fn() },
    $transaction: jest.fn((fn: (client: typeof tx) => unknown) => fn(tx)),
  };
  const posoStrategy = new PosoEffectStrategy(
    prisma as unknown as PrismaService,
  );
  const otherStrategy = {
    takesNumberAtConfirm: false,
    confirm: jest.fn(),
    resolveItemAddedAt: (_requested: string | undefined, now: Date) => now,
  };
  const registry = {
    get: (type: DocumentType) =>
      type === DocumentType.POSO ? posoStrategy : otherStrategy,
  };
  const sequence = { next: jest.fn() };
  const documentsQuery = { findDocumentDetail: jest.fn() };
  const service = new DocumentsService(
    prisma as unknown as PrismaService,
    registry as unknown as DocumentEffectsRegistry,
    sequence,
    documentsQuery as unknown as DocumentsQueryService,
  );

  const createDraft = (type: DocumentType) =>
    service.createDraft(
      {
        type,
        date: '2026-12-22',
        thirdPartyId: 'c1',
        items: [{ productId: 'p1', quantity: 1, unitPrice: 119000 }],
      },
      user,
    );
  const findSavedDraftNumber = (call: number): string =>
    tx.document.create.mock.calls[call][0].data.number;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(posoStrategy, 'validateCreate').mockResolvedValue();
    prisma.warehouse.findFirst.mockResolvedValue({ id: 'store-1' });
    prisma.customerBranch.findMany.mockResolvedValue([]);
    tx.document.create.mockResolvedValue({ derivedDocuments: [] });
    tx.document.updateMany.mockResolvedValue({ count: 1 });
    tx.document.findUniqueOrThrow.mockResolvedValue({
      thirdParty: {
        address: null,
        city: { code: '05001', departmentCode: '05' },
      },
      customerBranch: null,
    });
    sequence.next.mockResolvedValue('004821');
  });

  it('el borrador POSO no gasta consecutivo y guarda un provisional único que cabe en la columna', async () => {
    await createDraft(DocumentType.POSO);
    await createDraft(DocumentType.POSO);

    const [first, second] = [findSavedDraftNumber(0), findSavedDraftNumber(1)];
    expect(sequence.next).not.toHaveBeenCalled();
    // Sin dígitos: buscar "4821" en el listado no debe traer borradores al azar.
    expect(first).toMatch(/^BORR-[a-z]+$/);
    expect(first.length).toBeLessThanOrEqual(30);
    expect(second).not.toBe(first);
  });

  it.each(
    Object.values(DocumentType).filter((type) => type !== DocumentType.POSO),
  )('el borrador %s toma su consecutivo al crearse', async (type) => {
    await createDraft(type);

    expect(sequence.next).toHaveBeenCalledWith(tx, type);
    expect(findSavedDraftNumber(0)).toBe('004821');
  });

  it.each(['BORR-abcdef', '000123'])(
    'confirmar la POSO %s le asigna el consecutivo y crea su factura pendiente en la misma transacción',
    async (draftNumber) => {
      prisma.document.findUnique.mockResolvedValue(
        makeDraft(DocumentType.POSO, draftNumber),
      );

      await service.confirmDraft('doc-1', undefined, user);

      expect(sequence.next).toHaveBeenCalledTimes(1);
      expect(sequence.next).toHaveBeenCalledWith(tx, DocumentType.POSO);
      expect(tx.document.update).toHaveBeenCalledWith({
        where: { id: 'doc-1' },
        data: { number: '004821' },
      });
      // status y attempts salen del default de la tabla: pending y 0.
      expect(tx.electronicInvoice.create).toHaveBeenCalledTimes(1);
      expect(tx.electronicInvoice.create).toHaveBeenCalledWith({
        data: { documentId: 'doc-1' },
      });
    },
  );

  it('una POSO que no pasa las validaciones no toma consecutivo ni crea factura', async () => {
    prisma.document.findUnique.mockResolvedValue(
      makeDraft(DocumentType.POSO, 'BORR-abcdef', 100000),
    );

    await expect(
      service.confirmDraft('doc-1', undefined, user),
    ).rejects.toThrow(BadRequestException);

    expect(sequence.next).not.toHaveBeenCalled();
    expect(tx.document.update).not.toHaveBeenCalled();
    expect(tx.electronicInvoice.create).not.toHaveBeenCalled();
  });

  it('si falla la factura pendiente, el confirm falla completo', async () => {
    prisma.document.findUnique.mockResolvedValue(
      makeDraft(DocumentType.POSO, 'BORR-abcdef'),
    );
    tx.electronicInvoice.create.mockRejectedValueOnce(new Error('sin fila'));

    await expect(
      service.confirmDraft('doc-1', undefined, user),
    ).rejects.toThrow('sin fila');
    expect(documentsQuery.findDocumentDetail).not.toHaveBeenCalled();
  });

  it('confirmar una POS conserva su número y no crea factura electrónica', async () => {
    prisma.document.findUnique.mockResolvedValue(
      makeDraft(DocumentType.POS, '000050'),
    );

    await service.confirmDraft('doc-1', undefined, user);

    expect(otherStrategy.confirm).toHaveBeenCalledTimes(1);
    expect(sequence.next).not.toHaveBeenCalled();
    expect(tx.document.update).not.toHaveBeenCalled();
    expect(tx.electronicInvoice.create).not.toHaveBeenCalled();
  });
});
