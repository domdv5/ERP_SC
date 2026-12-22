import { Prisma, TaxRegime } from '@prisma/client';
import { calculateVerificationDigit } from '@/third-parties/helpers/document-number';

interface City {
  code: string;
  departmentCode: string;
}

export interface InvoiceDocument {
  number: string;
  notes: string | null;
  total: Prisma.Decimal;
  thirdParty: {
    name: string;
    email: string | null;
    phone: string | null;
    address: string | null;
    documentType: string;
    documentNumber: string;
    personType: string;
    ivaResponsible: boolean | null;
    taxRegime: TaxRegime | null;
    city: City | null;
  } | null;
  customerBranch: {
    address: string | null;
    phone: string | null;
    city: City | null;
  } | null;
  documentItems: {
    quantity: number;
    subtotal: Prisma.Decimal;
    taxAmount: Prisma.Decimal | null;
    product: { description: string };
  }[];
}

export type InvoiceData = ReturnType<typeof buildInvoiceData>;

// Códigos DIAN (tablas del diccionario de Britek)
const IDENTIFICATION_CODES: Record<string, string> = {
  CC: '13',
  NIT: '31',
  CE: '22',
  PAS: '41',
  TI: '12',
  RC: '11',
};

const NAME_MAX_LENGTH = 50;

function formatIdentification(type: string, number: string): string {
  if (type !== 'NIT') return number;
  return `${number}-${calculateVerificationDigit(number)}`;
}

function buildCustomer(document: InvoiceDocument) {
  const { thirdParty, customerBranch } = document;
  if (!thirdParty) throw new Error('La venta no tiene cliente');
  // Calle y ciudad salen siempre del mismo lugar
  const place =
    customerBranch?.address && customerBranch.city
      ? customerBranch
      : thirdParty;

  return {
    name: thirdParty.name.slice(0, NAME_MAX_LENGTH),
    email: thirdParty.email ?? '',
    phone: customerBranch?.phone ?? thirdParty.phone ?? '',
    address: place.address ?? '',
    cityCode: place.city?.code ?? '',
    departmentCode: place.city?.departmentCode ?? '',
    identificationType: IDENTIFICATION_CODES[thirdParty.documentType] ?? '',
    identification: formatIdentification(
      thirdParty.documentType,
      thirdParty.documentNumber,
    ),
    personType: thirdParty.personType === 'juridica' ? '1' : '2',
    regime: thirdParty.ivaResponsible ? '48' : '49',
    responsibility: thirdParty.taxRegime === 'rst' ? 'O-47' : 'R-99-PN',
  };
}

export function buildInvoiceData(document: InvoiceDocument) {
  const lines = document.documentItems.map((item) => ({
    description: item.product.description,
    unitValue: item.subtotal.div(item.quantity).toFixed(2),
    quantity: item.quantity.toFixed(2),
    base: item.subtotal.toFixed(2),
    tax: (item.taxAmount ?? new Prisma.Decimal(0)).toFixed(2),
  }));
  const sum = (values: string[]) =>
    values
      .reduce((total, value) => total.plus(value), new Prisma.Decimal(0))
      .toFixed(2);

  return {
    number: String(Number(document.number)),
    notes: document.notes ?? '',
    customer: buildCustomer(document),
    lines,
    totals: {
      base: sum(lines.map((line) => line.base)),
      tax: sum(lines.map((line) => line.tax)),
      total: document.total.toFixed(2),
    },
  };
}
