import { BadRequestException } from '@nestjs/common';
import { DocumentStatus, DocumentType } from '@/common/enums';
import type { JwtPayload } from '@/common/types';
import { PrismaService } from '@/prisma/prisma.service';
import { DocumentConversionService } from './document-conversion.service';
import { DocumentEffectsRegistry } from './strategies/document-effects.registry';

const user = {
  sub: 'u1',
  permissions: ['document.convert.PV'],
} as unknown as JwtPayload;

const makeSource = () => ({
  id: 'pv-1',
  type: DocumentType.PV,
  status: DocumentStatus.confirmed,
  thirdPartyId: 'c1',
  sellerId: 's1',
  customerBranchId: null,
  documentItems: [
    {
      productId: 'p1',
      quantity: 5,
      releasedQuantity: 2,
      convertedQuantity: 1,
      unitPrice: 10,
    },
  ],
  derivedDocuments: [],
});

describe('DocumentConversionService.convertReservationToSale: cantidades y reglas de la venta', () => {
  const tx = {
    $queryRaw: jest.fn(),
    document: { count: jest.fn(), create: jest.fn(), update: jest.fn() },
  };
  const prisma = {
    document: { findUnique: jest.fn() },
    warehouse: { findFirst: jest.fn() },
    $transaction: jest.fn((fn: (client: typeof tx) => unknown) => fn(tx)),
  };
  const validateCreate = jest.fn();
  const registry = { get: jest.fn(() => ({ validateCreate })) };
  const sequence = { next: jest.fn().mockResolvedValue('000001') };
  const service = new DocumentConversionService(
    prisma as unknown as PrismaService,
    registry as unknown as DocumentEffectsRegistry,
    sequence,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.document.findUnique.mockResolvedValue(makeSource());
    prisma.warehouse.findFirst.mockResolvedValue({ id: 'store-1' });
    tx.$queryRaw.mockResolvedValue([{ status: DocumentStatus.confirmed }]);
    tx.document.count.mockResolvedValue(0);
    tx.document.create.mockResolvedValue({
      id: 'pos-1',
      type: DocumentType.POS,
      derivedDocuments: [],
    });
  });

  it('la venta lleva solo lo pendiente: cantidad menos liberado menos convertido', async () => {
    await service.convertReservationToSale(
      'pv-1',
      { targetType: DocumentType.POS },
      user,
    );

    const { data } = tx.document.create.mock.calls[0][0];
    expect(data.documentItems.create).toEqual([
      expect.objectContaining({ productId: 'p1', quantity: 2, subtotal: 20 }),
    ]);
    expect(data.total).toBe(20);
    expect(validateCreate.mock.calls[0][0].items).toEqual([
      { productId: 'p1', quantity: 2, unitPrice: 10 },
    ]);
  });

  it('después de crear la venta marca el origen con quién y cuándo lo convirtió', async () => {
    await service.convertReservationToSale(
      'pv-1',
      { targetType: DocumentType.POS },
      user,
    );

    expect(tx.document.update).toHaveBeenCalledWith({
      where: { id: 'pv-1' },
      data: { convertedById: 'u1', convertedAt: expect.any(Date) },
    });
    expect(tx.document.update.mock.invocationCallOrder[0]).toBeGreaterThan(
      tx.document.create.mock.invocationCallOrder[0],
    );
  });

  it('si la venta destino no pasa sus reglas (cupo, precio) no se crea nada', async () => {
    validateCreate.mockRejectedValueOnce(
      new BadRequestException('Supera el cupo de crédito'),
    );

    await expect(
      service.convertReservationToSale(
        'pv-1',
        { targetType: DocumentType.COT },
        user,
      ),
    ).rejects.toThrow(new BadRequestException('Supera el cupo de crédito'));
    expect(registry.get).toHaveBeenCalledWith(DocumentType.COT);
    expect(validateCreate.mock.calls[0][0]).toMatchObject({
      type: DocumentType.COT,
      thirdPartyId: 'c1',
      sellerId: 's1',
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(tx.document.create).not.toHaveBeenCalled();
    expect(tx.document.update).not.toHaveBeenCalled();
  });
});
