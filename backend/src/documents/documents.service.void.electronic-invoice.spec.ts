import { DocumentType } from '@/common/enums';
import {
  createVoidHarness,
  fullUser,
  resetVoidHarness,
} from './documents.service.void.fixtures';

jest.mock('./helpers/stock.helpers', () => ({
  applyStockChange: jest.fn(),
  applyBinStockChange: jest.fn(),
  calculateAvgCostAfterVoid: jest.fn(),
  findLastPurchaseCostAfterVoid: jest.fn(),
}));

const ALREADY_ACCEPTED =
  'No se puede anular: la factura electrónica ya fue aceptada';
const NO_ANSWER =
  'No se puede anular: la factura electrónica se envió y no hay respuesta';

describe('DocumentsService.void: factura electrónica de la POSO', () => {
  const harness = createVoidHarness();
  const { tx, service, found, loadDocument } = harness;

  beforeEach(() => {
    resetVoidHarness(harness);
    loadDocument(DocumentType.POSO);
  });

  it.each([
    ['sin enviar', { status: 'pending', attempts: 0 }],
    ['rechazada', { status: 'rejected', attempts: 3 }],
    ['sin fila (venta vieja)', null],
  ])('se anula con la factura %s', async (_label, invoice) => {
    tx.electronicInvoice.findUnique.mockResolvedValue(invoice);

    await expect(
      service.voidConfirmedDocument('doc-1', fullUser),
    ).resolves.toBe(found);
  });

  it.each([
    ['aceptada', { status: 'sent', attempts: 1 }, ALREADY_ACCEPTED],
    ['enviada sin respuesta', { status: 'pending', attempts: 1 }, NO_ANSWER],
  ])('no se anula con la factura %s', async (_label, invoice, message) => {
    tx.electronicInvoice.findUnique.mockResolvedValue(invoice);

    await expect(
      service.voidConfirmedDocument('doc-1', fullUser),
    ).rejects.toThrow(message);
    expect(tx.accountsReceivable.deleteMany).not.toHaveBeenCalled();
  });

  it('lee la factura dentro de la transacción, después de bloquear el documento', async () => {
    await service.voidConfirmedDocument('doc-1', fullUser);

    expect(tx.electronicInvoice.findUnique).toHaveBeenCalledWith({
      where: { documentId: 'doc-1' },
      select: { status: true, attempts: true },
    });
    const [lockOrder] = tx.document.updateMany.mock.invocationCallOrder;
    const [readOrder] =
      tx.electronicInvoice.findUnique.mock.invocationCallOrder;
    expect(lockOrder).toBeLessThan(readOrder);
  });

  it('una POS no consulta factura electrónica', async () => {
    loadDocument(DocumentType.POS);

    await service.voidConfirmedDocument('doc-1', fullUser);

    expect(tx.electronicInvoice.findUnique).not.toHaveBeenCalled();
  });
});
