// Contrato de la factura electrónica de una venta, tal como viaja en JSON.

export type ElectronicInvoiceStatus = 'pending' | 'sent' | 'rejected';

export interface ElectronicInvoice {
  status: ElectronicInvoiceStatus;
  attempts: number;
  cufe: string | null;
  lastResponseMessage: string | null;
}
