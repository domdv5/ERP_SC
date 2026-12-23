import { withInvoiceView } from '@/electronic-invoice/invoice-state';
import { withPvStatus } from './pv-status.helper';

/** Agrega lo que se calcula en cada lectura: conversión de la reserva y factura electrónica. */
export function toDocumentResponse<
  T extends Parameters<typeof withPvStatus>[0] &
    Parameters<typeof withInvoiceView>[0],
>(document: T) {
  return withInvoiceView(withPvStatus(document));
}
