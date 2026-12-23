// Contrato de la factura electrónica de una venta, tal como viaja en JSON.

export type ElectronicInvoiceState =
  'accepted' | 'rejected' | 'in_process' | 'needs_review';

export interface ElectronicInvoice {
  state: ElectronicInvoiceState;
  // Motivo del rechazo o qué revisar; null si no hay nada que mostrar.
  message: string | null;
  canRetry: boolean;
}
