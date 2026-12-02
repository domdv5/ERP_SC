import type { SupplierPaymentVoidReason } from './types'

export const CREDITS_OVERFLOW_MESSAGE =
  'El saldo a favor es mayor que lo pendiente: aumenta el abono o desmárcalo'

export const SUPPLIER_PAYMENT_VOID_REASON_LABELS: Record<SupplierPaymentVoidReason, string> = {
  valor_equivocado: 'Valor equivocado',
  proveedor_equivocado: 'Proveedor equivocado',
  factura_equivocada: 'Factura equivocada',
  forma_pago_equivocada: 'Forma de pago equivocada',
  pago_duplicado: 'Pago duplicado',
  pago_no_realizado: 'Pago no realizado',
  otro: 'Otro',
}

export const SUPPLIER_PAYMENT_METHODS = ['efectivo_oficina', 'consignacion_oficina'] as const

export const VOID_INVALIDATE_KEYS = [
  'supplier-payments',
  'supplier-payments-open-items',
  'accounts-payable',
  'documents',
  'excesses',
]

export const MAX_VOID_REASON_LENGTH = 500

export const VOID_REASON_OPTIONS = Object.entries(SUPPLIER_PAYMENT_VOID_REASON_LABELS) as [
  SupplierPaymentVoidReason,
  string,
][]
