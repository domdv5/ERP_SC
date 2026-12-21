import { ForbiddenException } from '@nestjs/common';
import { DocumentStatus, DocumentType } from '@/common/enums';
import type { JwtPayload } from '@/common/types';
import { PrismaService } from '@/prisma/prisma.service';
import { DocumentsService } from './documents.service';
import { DocumentsQueryService } from './documents-query.service';
import { DocumentConversionService } from './document-conversion.service';
import { DocumentEffectsRegistry } from './strategies/document-effects.registry';

const makeUser = (permissions: string[]) =>
  ({ sub: 'u1', permissions }) as unknown as JwtPayload;

// Tiene permisos de otro tipo y otra acción, pero ninguno de los que piden las pruebas
const userWithoutPermission = makeUser([
  'document.void.POS',
  'document.create.EAI',
]);

describe('permiso por tipo de documento en el service', () => {
  const tx = {
    $queryRaw: jest.fn(),
    document: { create: jest.fn(), update: jest.fn(), delete: jest.fn() },
    documentItem: { deleteMany: jest.fn() },
    documentPayment: { deleteMany: jest.fn() },
  };
  const prisma = {
    document: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  const strategy = {
    validateCreate: jest.fn(),
    releaseItems: jest.fn(),
  };
  const registry = {
    get: jest.fn(() => strategy),
    getReservation: jest.fn(() => strategy),
  };
  const sequence = { next: jest.fn() };
  const documentsQuery = new DocumentsQueryService(
    prisma as unknown as PrismaService,
  );
  const service = new DocumentsService(
    prisma as unknown as PrismaService,
    registry as unknown as DocumentEffectsRegistry,
    sequence,
    documentsQuery,
  );
  const conversionService = new DocumentConversionService(
    prisma as unknown as PrismaService,
    registry as unknown as DocumentEffectsRegistry,
    sequence,
  );

  const loadDocument = (
    type: DocumentType,
    status: DocumentStatus = DocumentStatus.draft,
  ) =>
    prisma.document.findUnique.mockResolvedValue({
      id: 'doc-1',
      type,
      status,
      documentItems: [{ id: 'i1', productId: 'p1', quantity: 1 }],
      derivedDocuments: [],
      warehouseId: 'w1',
    });

  const expectNothingWritten = () => {
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.document.create).not.toHaveBeenCalled();
    expect(prisma.document.update).not.toHaveBeenCalled();
    expect(prisma.document.delete).not.toHaveBeenCalled();
    expect(tx.document.create).not.toHaveBeenCalled();
    expect(tx.document.update).not.toHaveBeenCalled();
    expect(tx.document.delete).not.toHaveBeenCalled();
    expect(tx.documentItem.deleteMany).not.toHaveBeenCalled();
    expect(tx.documentPayment.deleteMany).not.toHaveBeenCalled();
    expect(strategy.releaseItems).not.toHaveBeenCalled();
    expect(sequence.next).not.toHaveBeenCalled();
  };

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation(
      (callback: (client: typeof tx) => unknown) => callback(tx),
    );
  });

  it('createDraft sin document.create.{TIPO} → 403 y no escribe nada', async () => {
    await expect(
      service.createDraft(
        { type: DocumentType.CM, items: [] } as never,
        userWithoutPermission,
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(registry.get).not.toHaveBeenCalled();
    expectNothingWritten();
  });

  it('updateDraft sin document.create.{TIPO} → 403 y no escribe nada', async () => {
    loadDocument(DocumentType.CM);

    await expect(
      service.updateDraft('doc-1', {} as never, userWithoutPermission),
    ).rejects.toThrow(ForbiddenException);
    expectNothingWritten();
  });

  it('confirmDraft sin document.create.{TIPO} → 403 y no escribe nada', async () => {
    loadDocument(DocumentType.CM);

    await expect(
      service.confirmDraft('doc-1', undefined, userWithoutPermission),
    ).rejects.toThrow(ForbiddenException);
    expectNothingWritten();
  });

  it('deleteDraft sin document.create.{TIPO} → 403 y no borra nada', async () => {
    loadDocument(DocumentType.CM);

    await expect(
      service.deleteDraft('doc-1', userWithoutPermission),
    ).rejects.toThrow(ForbiddenException);
    expectNothingWritten();
  });

  it('releaseReservedItems sin document.release.{TIPO} → 403 y no libera nada', async () => {
    loadDocument(DocumentType.PV, DocumentStatus.confirmed);
    const user = makeUser(['document.create.PV', 'document.convert.PV']);

    await expect(
      service.releaseReservedItems(
        'doc-1',
        { items: [{ documentItemId: 'i1', quantity: 1 }] } as never,
        user,
      ),
    ).rejects.toThrow(ForbiddenException);
    expectNothingWritten();
  });

  it('duplicate sin document.create.{TIPO} → 403 y no crea nada', async () => {
    loadDocument(DocumentType.CM, DocumentStatus.confirmed);

    await expect(
      conversionService.duplicatePurchase('doc-1', userWithoutPermission),
    ).rejects.toThrow(ForbiddenException);
    expect(registry.get).not.toHaveBeenCalled();
    expectNothingWritten();
  });

  it('convert sin document.convert.{TIPO} → 403 y no crea la venta', async () => {
    loadDocument(DocumentType.PV, DocumentStatus.confirmed);
    const user = makeUser(['document.create.PV', 'document.release.PV']);

    await expect(
      conversionService.convertReservationToSale(
        'doc-1',
        { targetType: DocumentType.POS } as never,
        user,
      ),
    ).rejects.toThrow(ForbiddenException);
    expectNothingWritten();
  });
});
