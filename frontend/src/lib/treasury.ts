import type { TreasuryPaymentMethod } from '@contracts/supplier-payments'

export const TREASURY_PAYMENT_METHOD_LABELS: Record<TreasuryPaymentMethod, string> = {
  efectivo_almacen: 'Efectivo almacén',
  consignacion_almacen: 'Consignación almacén',
  cheque: 'Cheque',
  efectivo_oficina: 'Efectivo oficina',
  consignacion_oficina: 'Consignación oficina',
}
