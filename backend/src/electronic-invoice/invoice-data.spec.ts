import { Prisma } from '@prisma/client';
import { buildInvoiceData, InvoiceDocument } from './invoice-data';

const money = (value: string) => new Prisma.Decimal(value);

const sale = (overrides: Partial<InvoiceDocument> = {}): InvoiceDocument => ({
  number: '005002',
  notes: null,
  total: money('149700'),
  thirdParty: {
    name: 'Cliente de Pruebas',
    email: 'cliente@example.com',
    phone: '3000000000',
    address: 'Calle 1',
    documentType: 'NIT',
    documentNumber: '890942766',
    personType: 'juridica',
    ivaResponsible: null,
    taxRegime: null,
    withholdingAgentType: null,
    city: { code: '11001', departmentCode: '11' },
  },
  customerBranch: {
    address: 'Calle 50 # 50 - 50',
    phone: null,
    city: { code: '05001', departmentCode: '05' },
  },
  documentItems: [
    {
      quantity: 3,
      subtotal: money('125798.32'),
      taxAmount: money('23901.68'),
      product: { description: 'Legging' },
    },
  ],
  ...overrides,
});

describe('buildInvoiceData', () => {
  it.each([
    ['gran_contribuyente', null, 'O-13'],
    ['autorretenedor_renta', null, 'O-15'],
    ['agente_retencion_iva', null, 'O-23'],
    ['gran_contribuyente', 'rst', 'O-13'],
    ['ninguno', 'rst', 'O-47'],
    ['ninguno', 'ordinario', 'R-99-PN'],
  ] as const)(
    'retenedor %s y régimen %p dan %s',
    (withholdingAgentType, taxRegime, responsibility) => {
      const thirdParty = {
        ...sale().thirdParty!,
        withholdingAgentType,
        taxRegime,
      };

      expect(buildInvoiceData(sale({ thirdParty })).customer).toMatchObject({
        responsibility,
      });
    },
  );

  it('envía el número sin ceros y el NIT con dígito de verificación', () => {
    const data = buildInvoiceData(sale());

    expect(data.number).toBe('5002');
    expect(data.customer.identification).toBe('890942766-4');
  });

  it('un NIT viejo guardado con su dígito se envía igual', () => {
    const thirdParty = {
      ...sale().thirdParty!,
      documentNumber: '890942766-4',
    };

    expect(buildInvoiceData(sale({ thirdParty })).customer.identification).toBe(
      '890942766-4',
    );
  });

  it('usa los valores guardados de cada línea, sin recalcular el IVA', () => {
    const data = buildInvoiceData(sale());

    expect(data.lines).toEqual([
      {
        description: 'Legging',
        unitValue: '41932.77',
        quantity: '3.00',
        base: '125798.32',
        tax: '23901.68',
      },
    ]);
    expect(data.totals).toEqual({
      base: '125798.32',
      tax: '23901.68',
      total: '149700.00',
    });
  });

  it('envía el IVA guardado aunque un recálculo dé otro valor', () => {
    const data = buildInvoiceData(
      sale({
        documentItems: [
          {
            quantity: 1,
            subtotal: money('100.00'),
            taxAmount: money('18.99'),
            product: { description: 'Legging' },
          },
        ],
      }),
    );

    expect(data.lines[0].tax).toBe('18.99');
  });

  it('toma dirección y ciudad de la sucursal; sin sucursal, las del cliente', () => {
    expect(buildInvoiceData(sale()).customer).toMatchObject({
      address: 'Calle 50 # 50 - 50',
      cityCode: '05001',
      departmentCode: '05',
      phone: '3000000000',
    });
    expect(
      buildInvoiceData(sale({ customerBranch: null })).customer,
    ).toMatchObject({ address: 'Calle 1', cityCode: '11001' });
  });

  it('no mezcla la calle de la sucursal con la ciudad del cliente', () => {
    const customerBranch = { address: 'Calle 9', phone: null, city: null };

    expect(buildInvoiceData(sale({ customerBranch })).customer).toMatchObject({
      address: 'Calle 1',
      cityCode: '11001',
    });
  });

  it('usa la ciudad de la sucursal sin dirección solo si el cliente no tiene ciudad', () => {
    const customerBranch = { ...sale().customerBranch!, address: null };
    const thirdParty = { ...sale().thirdParty!, city: null };

    expect(
      buildInvoiceData(sale({ customerBranch, thirdParty })).customer,
    ).toMatchObject({ address: '', cityCode: '05001', departmentCode: '05' });
    expect(buildInvoiceData(sale({ customerBranch })).customer).toMatchObject({
      address: 'Calle 1',
      cityCode: '11001',
    });
  });

  it.each([
    [null, null, '49', 'R-99-PN'],
    [true, null, '48', 'R-99-PN'],
    [false, 'rst', '49', 'O-47'],
  ] as const)(
    'IVA %p y régimen %p dan %s / %s',
    (ivaResponsible, taxRegime, regime, responsibility) => {
      const thirdParty = {
        ...sale().thirdParty!,
        ivaResponsible,
        taxRegime,
      };

      expect(buildInvoiceData(sale({ thirdParty })).customer).toMatchObject({
        regime,
        responsibility,
      });
    },
  );
});
