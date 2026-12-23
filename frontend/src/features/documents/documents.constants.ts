import {
  ShoppingCart,
  Undo2,
  PackagePlus,
  PackageMinus,
  ArrowLeftRight,
  CalendarClock,
  Banknote,
  CreditCard,
  Truck,
  RotateCcw,
  FileCheck2,
  BadgeCheck,
  type LucideIcon,
} from 'lucide-react'
import { INVOICE_STATE_BADGE } from '@/lib/document-badges'
import type {
  DocumentType,
  DocumentVoidReason,
  EaiAdjustmentReason,
  CreditUsableIn,
  DvvRefundMethod,
  PaymentMethod,
} from './types'

// Etiquetas largas del filtro de listado y del selector "Tipo de operación" (el form excluye las ventas, tienen su propio checkout).
export const DOC_TYPE_SELECT_OPTIONS: { value: DocumentType; label: string }[] = [
  { value: 'CM', label: 'Compra' },
  { value: 'DVC', label: 'Devolución compra' },
  { value: 'EAI', label: 'Entrada ajuste' },
  { value: 'SAJ', label: 'Salida ajuste' },
  { value: 'T', label: 'Traslado' },
  { value: 'PV', label: 'Preventa' },
  { value: 'REM', label: 'Remisión' },
  { value: 'POS', label: 'Venta (POS)' },
  { value: 'COT', label: 'Venta crédito' },
  { value: 'DVV', label: 'Devolución venta' },
  { value: 'CMO', label: 'Factura de compra' },
  { value: 'POSO', label: 'Factura de venta' },
]

// Ventas, REM, DVV y CMO se crean desde su checkout o enlace del menú, no desde "Nueva operación".
export const NOT_IN_OPERATION_FORM: ReadonlySet<DocumentType> = new Set([
  'POS',
  'COT',
  'REM',
  'DVV',
  'CMO',
  'POSO',
])

export const PAYMENT_METHOD_OPTIONS: { value: PaymentMethod; label: string }[] = [
  { value: 'efectivo_almacen', label: 'Efectivo almacén' },
  { value: 'consignacion_almacen', label: 'Consignación almacén' },
  { value: 'credito', label: 'Crédito' },
]

// Modalidad de una devolución en venta — obligatoria al crear una DVV.
export const DVV_REFUND_METHOD_OPTIONS: { value: DvvRefundMethod; label: string }[] = [
  { value: 'saldo_a_favor', label: 'Saldo a favor del cliente' },
  { value: 'cambio_producto', label: 'Cambio de producto' },
  { value: 'devolucion_dinero', label: 'Devolución de dinero' },
]

// Destino del saldo a favor de una devolución en venta.
export const CREDIT_USABLE_IN_OPTIONS: {
  value: CreditUsableIn
  label: string
  helper: string
}[] = [
  { value: 'facturacion', label: 'En facturación', helper: 'Se descuenta en una próxima venta' },
  {
    value: 'administracion',
    label: 'En administración',
    helper: 'Se abona a deudas en el recibo de caja',
  },
]

// Motivo del ajuste — solo en entradas por ajuste. Etiquetas pensadas para el operador de
// tienda, no el nombre técnico interno.
export const EAI_ADJUSTMENT_REASON_OPTIONS: { value: EaiAdjustmentReason; label: string }[] = [
  { value: 'negativo', label: 'Negativo' },
  { value: 'inventario_general', label: 'Inventario general' },
  { value: 'traspaso_costo', label: 'Traspaso de costo desde otro producto' },
  { value: 'otro', label: 'Otro' },
]

// Ícono + borde de acento del encabezado; reusa los mismos colores por tipo que los pills.
export const DOC_TYPE_ACCENT: Record<
  DocumentType,
  {
    icon: LucideIcon
    iconBg: string
    iconText: string
    border: string
  }
> = {
  CM: {
    icon: ShoppingCart,
    iconBg: 'bg-blue-100   dark:bg-blue-500/20',
    iconText: 'text-blue-700   dark:text-blue-400',
    border: 'border-l-blue-500',
  },
  DVC: {
    icon: Undo2,
    iconBg: 'bg-amber-100  dark:bg-amber-500/20',
    iconText: 'text-amber-700  dark:text-amber-400',
    border: 'border-l-amber-500',
  },
  EAI: {
    icon: PackagePlus,
    iconBg: 'bg-teal-100   dark:bg-teal-500/20',
    iconText: 'text-teal-700   dark:text-teal-400',
    border: 'border-l-teal-500',
  },
  SAJ: {
    icon: PackageMinus,
    iconBg: 'bg-orange-100 dark:bg-orange-500/20',
    iconText: 'text-orange-700 dark:text-orange-400',
    border: 'border-l-orange-500',
  },
  T: {
    icon: ArrowLeftRight,
    iconBg: 'bg-purple-100 dark:bg-purple-500/20',
    iconText: 'text-purple-700 dark:text-purple-400',
    border: 'border-l-purple-500',
  },
  PV: {
    icon: CalendarClock,
    iconBg: 'bg-pink-100   dark:bg-pink-500/20',
    iconText: 'text-pink-700   dark:text-pink-400',
    border: 'border-l-pink-500',
  },
  REM: {
    icon: Truck,
    iconBg: 'bg-cyan-100   dark:bg-cyan-500/20',
    iconText: 'text-cyan-700   dark:text-cyan-400',
    border: 'border-l-cyan-500',
  },
  POS: {
    icon: Banknote,
    iconBg: 'bg-emerald-100 dark:bg-emerald-500/20',
    iconText: 'text-emerald-700 dark:text-emerald-400',
    border: 'border-l-emerald-500',
  },
  COT: {
    icon: CreditCard,
    iconBg: 'bg-indigo-100 dark:bg-indigo-500/20',
    iconText: 'text-indigo-700 dark:text-indigo-400',
    border: 'border-l-indigo-500',
  },
  DVV: {
    icon: RotateCcw,
    iconBg: 'bg-fuchsia-100 dark:bg-fuchsia-500/20',
    iconText: 'text-fuchsia-700 dark:text-fuchsia-400',
    border: 'border-l-fuchsia-500',
  },
  CMO: {
    icon: FileCheck2,
    iconBg: 'bg-sky-100    dark:bg-sky-500/20',
    iconText: 'text-sky-700    dark:text-sky-400',
    border: 'border-l-sky-500',
  },
  RMDVC: {
    icon: Undo2,
    iconBg: 'bg-amber-100  dark:bg-amber-500/20',
    iconText: 'text-amber-700  dark:text-amber-400',
    border: 'border-l-amber-500',
  },
  PE: {
    icon: ShoppingCart,
    iconBg: 'bg-blue-100   dark:bg-blue-500/20',
    iconText: 'text-blue-700   dark:text-blue-400',
    border: 'border-l-blue-500',
  },
  POSO: {
    icon: BadgeCheck,
    iconBg: 'bg-lime-100   dark:bg-lime-500/20',
    iconText: 'text-lime-700   dark:text-lime-400',
    border: 'border-l-lime-500',
  },
}

// Chip de conversión PV/REM (listado y detalle); solo en "pending"/"converted". Violeta/ámbar para no chocar con el verde de "confirmado".
export const PV_CONVERSION_BADGE: Record<
  'pending' | 'converted',
  { label: string; className: string }
> = {
  pending: {
    label: 'En conversión',
    className: 'bg-amber-100  text-amber-700  dark:bg-amber-500/20  dark:text-amber-400',
  },
  converted: {
    label: 'Convertida',
    className: 'bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-400',
  },
}

// Tipos con PDF en GET /documents/:id/print
export const PRINTABLE_TYPES: ReadonlySet<DocumentType> = new Set<DocumentType>([
  'CM',
  'DVC',
  'POS',
  'COT',
  'REM',
  'DVV',
  'PV',
  'POSO',
])

// Estado de una nota de saldo a favor: solo 'available' | 'used' en el backend.
export const DOCUMENT_CREDIT_STATUS_BADGE: Record<string, { label: string; className: string }> = {
  available: {
    label: 'Disponible',
    className: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400',
  },
  used: {
    label: 'Agotado',
    className: 'bg-gray-100 text-gray-600 dark:bg-gray-500/20 dark:text-gray-400',
  },
}

export const DOCUMENT_VOID_REASON_LABELS: Record<DocumentVoidReason, string> = {
  cantidad_equivocada: 'Cantidad equivocada',
  producto_equivocado: 'Producto equivocado',
  costo_equivocado: 'Costo o precio equivocado',
  proveedor_equivocado: 'Proveedor equivocado',
  cliente_equivocado: 'Cliente equivocado',
  bodega_equivocada: 'Bodega equivocada',
  documento_duplicado: 'Documento duplicado',
  operacion_no_realizada: 'Operación no realizada',
  otro: 'Otro',
}

const ALL_VOID_REASONS = Object.keys(DOCUMENT_VOID_REASON_LABELS) as DocumentVoidReason[]
const allReasonsExcept = (...excluded: DocumentVoidReason[]) =>
  ALL_VOID_REASONS.filter((reason) => !excluded.includes(reason))

// Debe coincidir con VOID_REASONS_BY_TYPE de backend/src/documents/helpers/document-void-reason.helpers.ts
export const DOCUMENT_VOID_REASONS_BY_TYPE: Partial<
  Record<DocumentType, readonly DocumentVoidReason[]>
> = {
  CM: allReasonsExcept('cliente_equivocado'),
  DVC: allReasonsExcept('cliente_equivocado'),
  CMO: allReasonsExcept('cliente_equivocado', 'bodega_equivocada'),
  DVV: allReasonsExcept('proveedor_equivocado'),
  EAI: [
    'cantidad_equivocada',
    'producto_equivocado',
    'costo_equivocado',
    'bodega_equivocada',
    'documento_duplicado',
    'otro',
  ],
}

export const ALL_TYPES: { value: string; label: string }[] = [
  { value: '', label: 'Todos los tipos' },
  ...DOC_TYPE_SELECT_OPTIONS,
]

export const DOCUMENTS_STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: '', label: 'Todos los estados' },
  { value: 'draft', label: 'Borrador' },
  { value: 'confirmed', label: 'Confirmado' },
  { value: 'voided', label: 'Anulado' },
]

export const INVOICE_STATE_OPTIONS: { value: string; label: string }[] = [
  { value: '', label: 'Todas las facturas DIAN' },
  ...Object.entries(INVOICE_STATE_BADGE).map(([state, { label }]) => ({
    value: state,
    label: `DIAN: ${label}`,
  })),
]

export const INVOICE_WARNING = 'Se enviará a la DIAN. Si la acepta, la venta ya no se podrá anular.'

export const DOCUMENTS_TABLE_COLUMNS = [
  'Número',
  'Fecha',
  'Tipo',
  'Tercero',
  'Marca',
  'Bodega',
  'Total',
  'Estado',
  'Historial',
]

export const STOCK_OUT_TYPES: readonly DocumentType[] = [
  'PV',
  'REM',
  'T',
  'SAJ',
  'DVC',
  'POS',
  'COT',
  'POSO',
]

// Tipos donde el mismo producto solo se agrupa con la fila anterior; el resto deja una fila por producto
export const SEPARATE_ROW_TYPES: readonly DocumentType[] = ['REM', 'COT', 'POS', 'POSO', 'DVV']

// Tipos que se valoran al precio de venta: al agregar un producto se precarga su salePrice
export const SALE_PRICE_TYPES: readonly DocumentType[] = ['PV', 'REM', 'DVV', 'POS', 'COT', 'POSO']

// Tarifa de IVA de la facturación oficial (CMO/POSO); el backend aplica el mismo 19%.
export const OFFICIAL_TAX_PERCENT = 19

export const MAX_VOID_REASON_LENGTH = 500
