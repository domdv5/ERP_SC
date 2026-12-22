import { ElectronicInvoiceService } from './electronic-invoice.service';

describe('ElectronicInvoiceService: consulta', () => {
  let row: any;
  let britek: any;
  let service: ElectronicInvoiceService;

  // Simula el where de la base: solo guarda si la fila sigue coincidiendo
  const save = ({ where, data }: any) => {
    const matches = ['cufe', 'status'].every(
      (field) => where[field] === undefined || where[field] === row[field],
    );
    if (matches) row = { ...row, ...data };
    return Promise.resolve({ count: matches ? 1 : 0 });
  };

  beforeEach(() => {
    row = {
      id: 'invoice-1',
      status: 'pending',
      attempts: 2,
      cufe: 'abc',
      lastAttemptAt: new Date(),
      hasUnansweredSend: false,
    };
    britek = { consult: jest.fn() };
    const electronicInvoice = {
      updateMany: jest.fn(save),
      update: jest.fn(save),
      findUniqueOrThrow: jest.fn(() => Promise.resolve({ ...row })),
    };
    service = new ElectronicInvoiceService(
      { electronicInvoice } as any,
      britek,
    );
  });

  it('con un envío anterior sin respuesta, un 89 no la rechaza', async () => {
    row.hasUnansweredSend = true;
    britek.consult.mockResolvedValue({ code: '89', message: 'Rechazo' });

    await service.process('invoice-1');

    expect(row).toMatchObject({ status: 'pending', nextCheckAt: null });
  });

  it('la respuesta de un CUFE viejo no pisa un registro nuevo', async () => {
    britek.consult.mockImplementation(() => {
      row.cufe = 'nuevo';
      return Promise.resolve({ code: '89', message: 'Rechazo' });
    });

    await service.process('invoice-1');

    expect(row).toMatchObject({ status: 'pending', cufe: 'nuevo' });
  });
});
