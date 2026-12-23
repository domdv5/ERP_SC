import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@/prisma/prisma.service';
import { CreateDocumentDto } from '@/documents/dto/index';
import { CmEffectStrategy } from './cm-effect.strategy';
import type { DocumentWithItems } from './document-effect.strategy';

const MISSING_MESSAGE = 'La compra requiere indicar quién recibió la mercancía';
const MISSING_BRAND = 'La compra requiere indicar la marca';
const INVALID_BRAND =
  'La marca no pertenece al proveedor seleccionado o está inactiva';
const OTHER_BRAND_PRODUCT =
  'Uno o más productos no pertenecen a la marca de la compra';
const INVALID_MESSAGE = 'La persona que recibió la mercancía no es válida';

describe('CmEffectStrategy: recibido por y marca', () => {
  const prisma = {
    thirdParty: { findUnique: jest.fn() },
    product: { findMany: jest.fn() },
    brand: { findFirst: jest.fn() },
  };
  const strategy = new CmEffectStrategy(prisma as unknown as PrismaService);
  const tx = {} as Prisma.TransactionClient;

  const makeDto = (overrides: Partial<CreateDocumentDto> = {}) =>
    ({
      thirdPartyId: 'sup-1',
      receiverId: 'rec-1',
      brandId: 'brand-1',
      items: [],
      ...overrides,
    }) as unknown as CreateDocumentDto;

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.product.findMany.mockResolvedValue([]);
    prisma.brand.findFirst.mockResolvedValue({ id: 'brand-1' });
    jest
      .spyOn(
        strategy as unknown as {
          assertValidSupplier: () => Promise<void>;
        },
        'assertValidSupplier',
      )
      .mockResolvedValue();
  });

  describe('validateCreate', () => {
    it('rechaza una compra sin receiverId', async () => {
      await expect(
        strategy.validateCreate(makeDto({ receiverId: undefined })),
      ).rejects.toThrow(new BadRequestException(MISSING_MESSAGE));
    });

    it('rechaza un tercero que no existe', async () => {
      prisma.thirdParty.findUnique.mockResolvedValue(null);

      await expect(strategy.validateCreate(makeDto())).rejects.toThrow(
        new BadRequestException(INVALID_MESSAGE),
      );
    });

    it('rechaza un tercero sin el rol de recibe mercancía', async () => {
      prisma.thirdParty.findUnique.mockResolvedValue({
        isReceiver: false,
        isActive: true,
      });

      await expect(strategy.validateCreate(makeDto())).rejects.toThrow(
        new BadRequestException(INVALID_MESSAGE),
      );
    });

    it('rechaza un receptor desactivado', async () => {
      prisma.thirdParty.findUnique.mockResolvedValue({
        isReceiver: true,
        isActive: false,
      });

      await expect(strategy.validateCreate(makeDto())).rejects.toThrow(
        new BadRequestException(INVALID_MESSAGE),
      );
    });

    it('acepta un tercero con el rol', async () => {
      prisma.thirdParty.findUnique.mockResolvedValue({
        isReceiver: true,
        isActive: true,
      });

      await expect(strategy.validateCreate(makeDto())).resolves.toBeUndefined();
    });

    describe('marca', () => {
      beforeEach(() => {
        prisma.thirdParty.findUnique.mockResolvedValue({
          isReceiver: true,
          isActive: true,
        });
      });

      it('rechaza una compra sin marca', async () => {
        await expect(
          strategy.validateCreate(makeDto({ brandId: undefined })),
        ).rejects.toThrow(new BadRequestException(MISSING_BRAND));
      });

      it('rechaza una marca de otro proveedor o inactiva', async () => {
        prisma.brand.findFirst.mockResolvedValue(null);

        await expect(strategy.validateCreate(makeDto())).rejects.toThrow(
          new BadRequestException(INVALID_BRAND),
        );
        expect(prisma.brand.findFirst).toHaveBeenCalledWith(
          expect.objectContaining({
            where: { id: 'brand-1', supplierId: 'sup-1', active: true },
          }),
        );
      });

      it('rechaza un producto de otra marca', async () => {
        prisma.product.findMany.mockResolvedValue([
          { id: 'p1', brandId: 'brand-1' },
          { id: 'p2', brandId: 'brand-2' },
        ]);

        await expect(strategy.validateCreate(makeDto())).rejects.toThrow(
          new BadRequestException(OTHER_BRAND_PRODUCT),
        );
      });

      it('acepta si todos los productos son de la marca', async () => {
        prisma.product.findMany.mockResolvedValue([
          { id: 'p1', brandId: 'brand-1' },
        ]);

        await expect(
          strategy.validateCreate(makeDto()),
        ).resolves.toBeUndefined();
      });
    });
  });

  describe('confirm', () => {
    const makeDocument = (
      receiverId: string | null,
      overrides: Record<string, unknown> = {},
    ) =>
      ({
        id: 'doc-1',
        warehouseId: 'wh-1',
        receiverId,
        brandId: 'brand-1',
        officialPurchase: false,
        thirdParty: { supplier: { id: 'sup-1' } },
        documentItems: [],
        ...overrides,
      }) as unknown as DocumentWithItems;

    it('rechaza un borrador de compra sin receptor', async () => {
      await expect(
        strategy.confirm(tx, makeDocument(null), 'u1'),
      ).rejects.toThrow(new BadRequestException(MISSING_MESSAGE));
    });

    it('rechaza un receptor sin el rol', async () => {
      prisma.thirdParty.findUnique.mockResolvedValue({
        isReceiver: false,
        isActive: true,
      });

      await expect(
        strategy.confirm(tx, makeDocument('rec-1'), 'u1'),
      ).rejects.toThrow(new BadRequestException(INVALID_MESSAGE));
    });

    it.each([
      ['sin marca', { brandId: null }, MISSING_BRAND],
      [
        'con un producto de otra marca',
        {
          documentItems: [{ productId: 'p2', product: { brandId: 'brand-2' } }],
        },
        OTHER_BRAND_PRODUCT,
      ],
    ])('rechaza un borrador %s', async (_case, overrides, message) => {
      prisma.thirdParty.findUnique.mockResolvedValue({
        isReceiver: true,
        isActive: true,
      });

      await expect(
        strategy.confirm(tx, makeDocument('rec-1', overrides), 'u1'),
      ).rejects.toThrow(new BadRequestException(message));
    });
  });
});
