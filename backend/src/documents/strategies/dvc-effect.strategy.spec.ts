import { Prisma } from '@prisma/client';
import { PrismaService } from '@/prisma/prisma.service';
import { DvcEffectStrategy } from './dvc-effect.strategy';
import type { DocumentWithItems } from './document-effect.strategy';

describe('DvcEffectStrategy: saldo a favor del proveedor', () => {
  const strategy = new DvcEffectStrategy({} as unknown as PrismaService);
  const tx = { supplierCredit: { create: jest.fn() } };

  const buildDocument = (total: number) =>
    ({
      id: 'dvc1',
      warehouseId: 'w1',
      total: new Prisma.Decimal(total),
      thirdParty: { supplier: { id: 'sup-1' } },
      documentItems: [],
    }) as unknown as DocumentWithItems;

  const confirm = (document: DocumentWithItems) =>
    strategy.confirm(tx as unknown as Prisma.TransactionClient, document, 'u1');

  beforeEach(() => {
    jest.resetAllMocks();
    jest
      .spyOn(
        strategy as unknown as {
          assertItemsMatchSupplierBrands: () => Promise<void>;
        },
        'assertItemsMatchSupplierBrands',
      )
      .mockResolvedValue(undefined);
  });

  it('total que redondea a $0 confirma sin crear saldo', async () => {
    await confirm(buildDocument(0.4));
    expect(tx.supplierCredit.create).not.toHaveBeenCalled();
  });

  it('total mayor a $0 sí crea el saldo', async () => {
    await confirm(buildDocument(1500.4));
    expect(tx.supplierCredit.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        amount: 1500,
        balance: 1500,
      }) as unknown,
    });
  });
});
