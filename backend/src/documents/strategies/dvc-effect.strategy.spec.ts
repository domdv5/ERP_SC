import { Prisma } from '@prisma/client';
import { PrismaService } from '@/prisma/prisma.service';
import { DvcEffectStrategy } from './dvc-effect.strategy';
import type { DocumentWithItems } from './document-effect.strategy';

describe('DvcEffectStrategy: saldo a favor del proveedor', () => {
  const strategy = new DvcEffectStrategy({} as unknown as PrismaService);
  const tx = {
    supplierCredit: { create: jest.fn() },
    warehouse: { findUniqueOrThrow: jest.fn() },
    inventory: { findUnique: jest.fn() },
  };
  const moveStock = jest.fn();

  const buildItems = () => [
    {
      id: 'item-1',
      productId: 'prod-1',
      quantity: 3,
      unitCost: new Prisma.Decimal(0.1),
      product: { code: 'P1', brandId: 'brand-1' },
    },
  ];

  const buildDocument = (total: number) =>
    ({
      id: 'dvc1',
      warehouseId: 'w1',
      total: new Prisma.Decimal(total),
      thirdParty: { supplier: { id: 'sup-1' } },
      documentItems: buildItems(),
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
    jest
      .spyOn(
        strategy as unknown as { moveStock: () => Promise<void> },
        'moveStock',
      )
      .mockImplementation(moveStock);
    tx.warehouse.findUniqueOrThrow.mockResolvedValue({ type: 'warehouse' });
    tx.inventory.findUnique.mockResolvedValue({ quantity: 10 });
  });

  const expectedStockCall = {
    productId: 'prod-1',
    warehouseId: 'w1',
    movementType: 'return',
    quantity: -3,
    unitCost: 0.1,
    documentId: 'dvc1',
    documentItemId: 'item-1',
    userId: 'u1',
  };

  it('total que redondea a $0 con ítems reales saca el stock igual y no crea saldo', async () => {
    await confirm(buildDocument(0.3));
    expect(moveStock).toHaveBeenCalledTimes(1);
    expect(moveStock).toHaveBeenCalledWith(tx, expectedStockCall);
    expect(tx.supplierCredit.create).not.toHaveBeenCalled();
  });

  it('total mayor a $0 con ítems reales saca el stock con la misma llamada', async () => {
    await confirm(buildDocument(1500.4));
    expect(moveStock).toHaveBeenCalledTimes(1);
    expect(moveStock).toHaveBeenCalledWith(tx, expectedStockCall);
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
