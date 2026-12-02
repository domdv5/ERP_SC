import type { CustomerPaymentDiscountReason, CustomerPaymentVoidReason } from './types'

// Valor de customerBranchId para las facturas sin sucursal
export const NO_BRANCH = 'none'

export const CREDITS_OVERFLOW_MESSAGE =
  'El saldo a favor es mayor que lo pendiente: aumenta el abono o desmárcalo'

export const CUSTOMER_PAYMENT_VOID_REASON_LABELS: Record<CustomerPaymentVoidReason, string> = {
  valor_equivocado: 'Valor equivocado',
  cliente_equivocado: 'Cliente equivocado',
  factura_equivocada: 'Factura equivocada',
  forma_pago_equivocada: 'Forma de pago equivocada',
  pago_duplicado: 'Pago duplicado',
  pago_no_recibido: 'Pago no recibido',
  otro: 'Otro',
}

export const CUSTOMER_PAYMENT_METHODS = ['efectivo_oficina', 'consignacion_oficina'] as const

export const CUSTOMER_PAYMENT_DISCOUNT_REASONS = [
  'descuento_comercial',
  'oferta',
  'donacion',
  'fidelizacion',
  'mercancia_extraviada',
  'castigo_cartera',
  'promocion',
] as const

export const CUSTOMER_PAYMENT_DISCOUNT_REASON_LABELS: Record<
  CustomerPaymentDiscountReason,
  string
> = {
  descuento_comercial: 'Descuento Comercial',
  oferta: 'Oferta',
  donacion: 'Donación',
  fidelizacion: 'Fidelización',
  mercancia_extraviada: 'Mercancía Extraviada',
  castigo_cartera: 'Castigo de Cartera',
  promocion: 'Promoción',
}

// Únicos motivos que pueden saldar toda la deuda sin que entre dinero (mismo criterio que el backend).
export const FULL_COVER_DISCOUNT_REASONS: readonly CustomerPaymentDiscountReason[] = [
  'castigo_cartera',
  'mercancia_extraviada',
]

export const MAX_VOID_REASON_LENGTH = 500

export const VOID_REASON_OPTIONS = Object.entries(CUSTOMER_PAYMENT_VOID_REASON_LABELS) as [
  CustomerPaymentVoidReason,
  string,
][]

export const CUSTOMER_PAYMENT_METHODS_TABLE_COLUMNS = ['Método', 'Monto', 'Referencia', 'Banco']

export const CUSTOMER_PAYMENT_RECEIVABLES_TABLE_COLUMNS = [
  '',
  'Documento',
  'Fecha',
  'Saldo',
  'Abono',
]

export const CUSTOMER_PAYMENT_CREDITS_TABLE_COLUMNS = [
  'Fecha',
  'Origen',
  'Saldo',
  'Usar en este recibo',
]
