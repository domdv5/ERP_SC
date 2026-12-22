import { ElectronicInvoiceWorker } from './electronic-invoice.worker';

describe('ElectronicInvoiceWorker', () => {
  let service: any;
  let britek: any;
  let worker: ElectronicInvoiceWorker;

  beforeEach(() => {
    service = {
      findDueIds: jest.fn().mockResolvedValue(['a', 'b']),
      process: jest.fn().mockResolvedValue(undefined),
    };
    britek = { isConfigured: jest.fn().mockReturnValue(true) };
    worker = new ElectronicInvoiceWorker(service, britek);
  });

  it('sin configuración de Britek no toca ninguna factura', async () => {
    britek.isConfigured.mockReturnValue(false);

    await worker.processPending();

    expect(service.findDueIds).not.toHaveBeenCalled();
  });

  it('si una factura falla, sigue con las demás', async () => {
    service.process.mockRejectedValueOnce(new Error('boom'));

    await worker.processPending();

    expect(service.process).toHaveBeenCalledTimes(2);
  });

  it('no empieza una vuelta mientras la anterior sigue', async () => {
    let finish: () => void = () => {};
    service.process.mockReturnValueOnce(
      new Promise<void>((resolve) => (finish = resolve)),
    );

    const first = worker.processPending();
    await worker.processPending();
    finish();
    await first;

    expect(service.findDueIds).toHaveBeenCalledTimes(1);
  });
});
