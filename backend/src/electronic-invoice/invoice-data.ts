import { Prisma, TaxRegime, WithholdingAgentType } from '@prisma/client';
import { formatDocumentNumber } from '@/third-parties/helpers/document-number';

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
    withholdingAgentType: WithholdingAgentType | null;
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

const WITHHOLDING_CODES: Record<WithholdingAgentType, string | null> = {
  ninguno: null,
  gran_contribuyente: 'O-13',
  autorretenedor_renta: 'O-15',
  agente_retencion_iva: 'O-23',
};

const NAME_MAX_LENGTH = 50;

// Britek acepta un solo código: el tipo de retenedor va antes que el régimen simple
function findResponsibility(
  withholdingAgentType: WithholdingAgentType | null,
  taxRegime: TaxRegime | null,
): string {
  const withholdingCode =
    withholdingAgentType && WITHHOLDING_CODES[withholdingAgentType];
  if (withholdingCode) return withholdingCode;
  return taxRegime === 'rst' ? 'O-47' : 'R-99-PN';
}

interface Place {
  address: string | null;
  city: City | null;
}

/** Calle y ciudad salen siempre del mismo lugar; sin ciudad Britek rechaza la factura. */
export function findInvoicePlace(
  thirdParty: Place,
  customerBranch: Place | null,
): Place {
  if (!customerBranch?.city) return thirdParty;
  const useBranch = customerBranch.address || !thirdParty.city;
  return useBranch ? customerBranch : thirdParty;
}

function buildCustomer(document: InvoiceDocument) {
  const { thirdParty, customerBranch } = document;
  if (!thirdParty) throw new Error('La venta no tiene cliente');
  const place = findInvoicePlace(thirdParty, customerBranch);

  return {
    name: thirdParty.name.slice(0, NAME_MAX_LENGTH),
    email: thirdParty.email ?? '',
    phone: customerBranch?.phone ?? thirdParty.phone ?? '',
    address: place.address ?? '',
    cityCode: place.city?.code ?? '',
    departmentCode: place.city?.departmentCode ?? '',
    identificationType: IDENTIFICATION_CODES[thirdParty.documentType] ?? '',
    identification: formatDocumentNumber(
      thirdParty.documentType,
      thirdParty.documentNumber,
    ),
    personType: thirdParty.personType === 'juridica' ? '1' : '2',
    regime: thirdParty.ivaResponsible ? '48' : '49',
    responsibility: findResponsibility(
      thirdParty.withholdingAgentType,
      thirdParty.taxRegime,
    ),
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
