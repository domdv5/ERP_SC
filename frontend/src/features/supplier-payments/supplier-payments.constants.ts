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

export const SUPPLIER_PAYMENT_METHODS_TABLE_COLUMNS = ['Método', 'Monto', 'Referencia', 'Banco']

export const SUPPLIER_PAYMENT_ALLOCATIONS_TABLE_COLUMNS = [
  'Documento',
  'Abonado',
  'Dinero pagado',
  'Saldo a favor',
]

export const SUPPLIER_PAYMENT_PAYABLES_TABLE_COLUMNS = ['', 'Documento', 'Fecha', 'Saldo', 'Abono']

export const SUPPLIER_PAYMENT_CREDITS_TABLE_COLUMNS = [
  'Fecha',
  'Origen',
  'Saldo',
  'Usar en este egreso',
]

export const SUPPLIER_PAYMENTS_TABLE_COLUMNS = [
  'Número',
  'Fecha',
  'Proveedor',
  'Dinero pagado',
  'Saldo a favor',
  'Estado',
]
