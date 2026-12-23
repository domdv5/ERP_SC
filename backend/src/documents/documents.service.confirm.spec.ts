import { ConflictException } from '@nestjs/common';
import { DocumentStatus, DocumentType } from '@/common/enums';
import type { JwtPayload } from '@/common/types';
import { PrismaService } from '@/prisma/prisma.service';
import { SequenceService } from '@/common/sequence/sequence.service';
import { DocumentsService } from './documents.service';
import { DocumentsQueryService } from './documents-query.service';
import { DocumentEffectsRegistry } from './strategies/document-effects.registry';

const user = {
  sub: 'u1',
  permissions: ['document.create.POS', 'document.create.CM'],
} as unknown as JwtPayload;

describe('DocumentsService: confirmar y editar borradores', () => {
  const tx = {
    document: {
      updateMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  };
  const prisma = {
    document: { findUnique: jest.fn() },
    $transaction: jest.fn((fn: (client: typeof tx) => unknown) => fn(tx)),
  };
  const saleStrategy = {
    usesTodayDate: true,
    tracksReceiver: false,
    tracksBrand: false,
    tracksCustomerBranch: true,
    confirm: jest.fn(),
  };
  const purchaseStrategy = {
    usesTodayDate: false,
    tracksReceiver: true,
    tracksBrand: true,
    tracksCustomerBranch: false,
  };
  const reservationStrategy = {
    releaseItems: jest.fn(),
    consumeForConversion: jest.fn(),
  };
  const registry = {
    get: jest.fn((type: string) => {
      if (type === DocumentType.PV) return reservationStrategy;
      if (type === DocumentType.CM) return purchaseStrategy;
      return saleStrategy;
    }),
  };
  const documentsQuery = { findDocumentDetail: jest.fn() };
  const service = new DocumentsService(
    prisma as unknown as PrismaService,
    registry as unknown as DocumentEffectsRegistry,
    {} as SequenceService,
    documentsQuery as unknown as DocumentsQueryService,
  );

  const pvSource = {
    id: 'pv-1',
    type: DocumentType.PV,
    status: DocumentStatus.confirmed,
    documentItems: [
      {
        id: 'pv-item-1',
        productId: 'p1',
        quantity: 5,
        releasedQuantity: 0,
        convertedQuantity: 0,
      },
    ],
  };
  const posFromPv = {
    id: 'pos-1',
    type: DocumentType.POS,
    status: DocumentStatus.draft,
    sourceDocumentId: 'pv-1',
    documentItems: [{ id: 'pos-item-1', productId: 'p1', quantity: 3 }],
  };

  beforeEach(() => {
    jest.clearAllMocks();
    tx.document.updateMany.mockResolvedValue({ count: 1 });
    tx.document.update.mockResolvedValue({ derivedDocuments: [] });
  });

  it('confirmDraft de una venta convertida descuenta lo vendido de la reserva de la PV', async () => {
    prisma.document.findUnique.mockResolvedValue(posFromPv);
    tx.document.findUnique.mockResolvedValue(pvSource);

    await service.confirmDraft('pos-1', undefined, user);

    expect(reservationStrategy.consumeForConversion).toHaveBeenCalledWith(
      tx,
      pvSource,
      [{ documentItemId: 'pv-item-1', quantity: 3 }],
      'u1',
    );
  });

  it('confirmDraft da 409 y no aplica efectos si otro proceso ya reclamó el borrador', async () => {
    prisma.document.findUnique.mockResolvedValue(posFromPv);
    tx.document.updateMany.mockResolvedValue({ count: 0 });

    const confirming = service.confirmDraft('pos-1', undefined, user);

    await expect(confirming).rejects.toThrow(ConflictException);
    await expect(confirming).rejects.toThrow(
      'Solo se pueden confirmar documentos en borrador',
    );
    expect(saleStrategy.confirm).not.toHaveBeenCalled();
    expect(reservationStrategy.consumeForConversion).not.toHaveBeenCalled();
  });

  it('updateDraft de una CM guarda el receptor y la marca, y descarta la sucursal', async () => {
    prisma.document.findUnique.mockResolvedValue({
      id: 'cm-1',
      type: DocumentType.CM,
      status: DocumentStatus.draft,
    });

    await service.updateDraft(
      'cm-1',
      { receiverId: 'r1', brandId: 'brand-1', customerBranchId: 'b1' },
      user,
    );

    const data = tx.document.update.mock.calls[0][0].data;
    expect(data.receiverId).toBe('r1');
    expect(data.brandId).toBe('brand-1');
    expect(data).not.toHaveProperty('customerBranchId');
  });

  it('updateDraft de una venta guarda la sucursal y descarta el receptor y la marca', async () => {
    prisma.document.findUnique.mockResolvedValue({
      id: 'pos-2',
      type: DocumentType.POS,
      status: DocumentStatus.draft,
    });

    await service.updateDraft(
      'pos-2',
      { receiverId: 'r1', brandId: 'brand-1', customerBranchId: 'b1' },
      user,
    );

    const data = tx.document.update.mock.calls[0][0].data;
    expect(data.customerBranchId).toBe('b1');
    expect(data).not.toHaveProperty('receiverId');
    expect(data).not.toHaveProperty('brandId');
  });
});
