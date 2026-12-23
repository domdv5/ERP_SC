import { BadRequestException } from '@nestjs/common';
import { DocumentStatus, DocumentType } from '@/common/enums';
import type { JwtPayload } from '@/common/types';
import { PrismaService } from '@/prisma/prisma.service';
import { DocumentConversionService } from './document-conversion.service';
import { DocumentEffectsRegistry } from './strategies/document-effects.registry';
import { CmEffectStrategy } from './strategies/cm-effect.strategy';

const user = {
  sub: 'u1',
  permissions: ['document.create.CM'],
} as unknown as JwtPayload;

const makeSource = (
  receiverId: string | null,
  brandId: string | null = 'brand-1',
) => ({
  id: 'cm-1',
  type: DocumentType.CM,
  status: DocumentStatus.confirmed,
  warehouseId: 'w1',
  thirdPartyId: 'sup-1',
  receiverId,
  brandId,
  notes: null,
  documentItems: [
    {
      productId: 'p1',
      quantity: 2,
      unitCost: 5,
      unitPrice: 0,
      observaciones: null,
    },
  ],
});

describe('DocumentConversionService.duplicatePurchase', () => {
  const tx = { document: { create: jest.fn() } };
  const prisma = {
    document: { findUnique: jest.fn() },
    thirdParty: { findUnique: jest.fn() },
    product: { findMany: jest.fn() },
    brand: { findFirst: jest.fn() },
    $transaction: jest.fn((fn: (client: typeof tx) => unknown) => fn(tx)),
  };
  const strategy = new CmEffectStrategy(prisma as unknown as PrismaService);
  const registry = { get: jest.fn(() => strategy) };
  const sequence = { next: jest.fn().mockResolvedValue('CM-2') };
  const service = new DocumentConversionService(
    prisma as unknown as PrismaService,
    registry as unknown as DocumentEffectsRegistry,
    sequence,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.product.findMany.mockResolvedValue([]);
    prisma.brand.findFirst.mockResolvedValue({ id: 'brand-1' });
    prisma.thirdParty.findUnique.mockResolvedValue({
      isReceiver: true,
      isActive: true,
    });
    const internals = strategy as unknown as {
      assertValidSupplier: () => Promise<void>;
    };
    jest.spyOn(internals, 'assertValidSupplier').mockResolvedValue();
    tx.document.create.mockResolvedValue({
      id: 'cm-2',
      type: DocumentType.CM,
      derivedDocuments: [],
    });
  });

  it('copia costos, precios y observaciones y recalcula subtotales y total al costo', async () => {
    prisma.document.findUnique.mockResolvedValue({
      ...makeSource('rec-1'),
      documentItems: [
        {
          productId: 'p1',
          quantity: 2,
          unitCost: 5,
          unitPrice: 0,
          observaciones: null,
        },
        {
          productId: 'p2',
          quantity: 4,
          unitCost: 3.5,
          unitPrice: 9,
          observaciones: 'talla M',
        },
      ],
    });

    await service.duplicatePurchase('cm-1', user);

    const { data } = tx.document.create.mock.calls[0][0];
    expect(data.documentItems.create).toEqual([
      {
        productId: 'p1',
        quantity: 2,
        unitCost: 5,
        unitPrice: 0,
        observaciones: undefined,
        subtotal: 10,
      },
      {
        productId: 'p2',
        quantity: 4,
        unitCost: 3.5,
        unitPrice: 9,
        observaciones: 'talla M',
        subtotal: 14,
      },
    ]);
    expect(data.total).toBe(24);
    expect(data.status).toBe(DocumentStatus.draft);
    expect(data.warehouseId).toBe('w1');
  });

  it('valida con el receptor del original y lo guarda en la copia', async () => {
    prisma.document.findUnique.mockResolvedValue(makeSource('rec-1'));
    const validateCreate = jest.spyOn(strategy, 'validateCreate');

    await service.duplicatePurchase('cm-1', user);

    expect(validateCreate).toHaveBeenCalledWith(
      expect.objectContaining({ receiverId: 'rec-1' }),
    );
    expect(tx.document.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ receiverId: 'rec-1' }),
      }),
    );
  });

  const makeOldPurchase = (...productBrandIds: string[]) => ({
    ...makeSource('rec-1', null),
    documentItems: productBrandIds.map((brandId, index) => ({
      productId: `p${index}`,
      quantity: 1,
      unitCost: 5,
      unitPrice: 0,
      observaciones: null,
      product: { brandId },
    })),
  });

  it('copia la marca del original', async () => {
    prisma.document.findUnique.mockResolvedValue(makeSource('rec-1'));

    await service.duplicatePurchase('cm-1', user);

    expect(tx.document.create.mock.calls[0][0].data.brandId).toBe('brand-1');
  });

  it('una compra anterior sin marca toma la única marca de sus productos', async () => {
    prisma.document.findUnique.mockResolvedValue(
      makeOldPurchase('brand-1', 'brand-1'),
    );

    await service.duplicatePurchase('cm-1', user);

    expect(tx.document.create.mock.calls[0][0].data.brandId).toBe('brand-1');
  });

  it('rechaza duplicar una compra anterior con productos de varias marcas', async () => {
    prisma.document.findUnique.mockResolvedValue(
      makeOldPurchase('brand-1', 'brand-2'),
    );

    await expect(service.duplicatePurchase('cm-1', user)).rejects.toThrow(
      new BadRequestException(
        'La compra original tiene productos de varias marcas; crea una compra por cada marca',
      ),
    );
    expect(tx.document.create).not.toHaveBeenCalled();
  });

  it('rechaza duplicar una compra sin receptor y no crea nada', async () => {
    prisma.document.findUnique.mockResolvedValue(makeSource(null));

    await expect(service.duplicatePurchase('cm-1', user)).rejects.toThrow(
      new BadRequestException(
        'La compra requiere indicar quién recibió la mercancía',
      ),
    );
    expect(tx.document.create).not.toHaveBeenCalled();
  });
});
