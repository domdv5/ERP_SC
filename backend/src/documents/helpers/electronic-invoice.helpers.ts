import { BadRequestException } from '@nestjs/common';

export type ElectronicInvoiceState = {
  status: 'pending' | 'sent' | 'rejected';
  attempts: number;
};

// Si la DIAN tiene o puede tener la factura, anular dejaría una venta declarada que el ERP no conoce
export function assertInvoiceAllowsVoid(
  invoice: ElectronicInvoiceState | null,
): void {
  if (!invoice || invoice.status === 'rejected') return;
  if (invoice.status === 'sent') {
    throw new BadRequestException(
      'No se puede anular: la factura electrónica ya fue aceptada',
    );
  }
  if (invoice.attempts > 0) {
    throw new BadRequestException(
      'No se puede anular: la factura electrónica se envió y no hay respuesta',
    );
  }
}
