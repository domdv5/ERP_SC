import { buildConsultXml, buildRegisterXml } from './britek-xml';
import type { InvoiceData } from './invoice-data';

const data: InvoiceData = {
  number: '5002',
  notes: '',
  customer: {
    name: 'Pérez & <Hijos>',
    email: 'cliente@example.com',
    phone: '',
    address: 'Calle 1',
    cityCode: '05001',
    departmentCode: '05',
    identificationType: '31',
    identification: '890942766-4',
    personType: '1',
    regime: '49',
    responsibility: 'R-99-PN',
  },
  lines: [
    {
      description: 'Legging',
      unitValue: '41932.77',
      quantity: '1.00',
      base: '41932.77',
      tax: '7967.23',
    },
  ],
  totals: { base: '41932.77', tax: '7967.23', total: '49900.00' },
};

const config = {
  issuerNit: '900000000-7',
  user: 'usuario',
  passwordHash: 'hash',
};

describe('buildRegisterXml', () => {
  it('escapa el texto y no envía CodigoDetalle', () => {
    const xml = buildRegisterXml(config, data);

    expect(xml).toContain(
      '<wsin:RazonSocialAdquiriente>Pérez &amp; &lt;Hijos&gt;</wsin:RazonSocialAdquiriente>',
    );
    expect(xml).toContain('<wsin:NumeroFactura>5002</wsin:NumeroFactura>');
    expect(xml).not.toContain('CodigoDetalle');
  });
});

describe('buildRegisterXml: montos y orden', () => {
  const xml = buildRegisterXml(config, data);

  it.each([
    ['ValorUnitario', '41932.77'],
    ['Cantidad', '1.00'],
    ['BaseImpuesto', '41932.77'],
    ['ValorImpuesto', '7967.23'],
    ['ValorTotalDetalle', '41932.77'],
    ['ValorTotalBruto', '41932.77'],
    ['ValorTotalImpuestos', '7967.23'],
    ['ValorTotalNeto', '49900.00'],
  ])('%s lleva %s', (tag, value) => {
    expect(xml).toContain(`<wsin:${tag}>${value}</wsin:${tag}>`);
  });

  // El servicio ignora o rechaza etiquetas fuera de su orden
  it('respeta el orden de las etiquetas', () => {
    const tags = [...xml.matchAll(/<wsin:(\w+)/g)].map((match) => match[1]);

    expect(tags).toMatchSnapshot();
  });
});

describe('buildConsultXml', () => {
  it('pide el estado de un CUFE', () => {
    expect(buildConsultXml('abc')).toContain('<tem:Cufe>abc</tem:Cufe>');
  });
});
