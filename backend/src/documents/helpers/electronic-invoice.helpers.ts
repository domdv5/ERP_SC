import { BadRequestException } from '@nestjs/common';
import { ElectronicInvoice, ElectronicInvoiceStatus } from '@prisma/client';

export type ElectronicInvoiceState = Pick<
  ElectronicInvoice,
  'status' | 'attempts'
>;

// Si la DIAN tiene o puede tener la factura, anular dejaría una venta declarada que el ERP no conoce
export function assertInvoiceAllowsVoid(
  invoice: ElectronicInvoiceState | null,
): void {
  if (!invoice || invoice.status === ElectronicInvoiceStatus.rejected) return;
  if (invoice.status === ElectronicInvoiceStatus.sent) {
    throw new BadRequestException(
      'No se puede anular: la factura electrónica ya fue enviada',
    );
  }
  if (invoice.attempts > 0) {
    throw new BadRequestException(
      'No se puede anular: la factura electrónica se envió y no hay respuesta',
    );
  }
}
