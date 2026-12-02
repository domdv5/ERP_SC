import type {
  AccountsPayableHistoryEntry,
  AccountsPayableStatus,
  PayableSuppliersSort,
  PayableSuppliersStatus,
} from './types'
import type { DocumentType } from '@/features/documents'

export const STATUS_LABELS: Record<AccountsPayableStatus, { label: string; className: string }> = {
  pending: {
    label: 'Pendiente',
    className: 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-400',
  },
  partial: {
    label: 'Parcial',
    className: 'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-400',
  },
  paid: {
    label: 'Pagado',
    className: 'bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-400',
  },
}

/** Mapa local de etiquetas: los tipos de documento que pueden originar una cuenta por pagar. */
export const DOCUMENT_TYPE_LABELS: Partial<Record<DocumentType, string>> = {
  CM: 'Compra',
  DVC: 'Dev. Compra',
  EAI: 'Entrada Ajuste',
  SAJ: 'Salida Ajuste',
  T: 'Traslado',
}

// Distingue de un vistazo el origen de cada fila del historial:
// egreso o nota crédito aplicada a mano.
export const ORIGIN_BADGE: Record<
  AccountsPayableHistoryEntry['source'],
  { label: string; className: string }
> = {
  supplier_payment: {
    label: 'Egreso',
    className: 'bg-brand-secondary/10 text-brand-secondary',
  },
  nota_credito_historica: {
    label: 'Nota crédito histórica',
    className: 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-400',
  },
}

export const ACCOUNTS_PAYABLE_STATUS_OPTIONS: {
  value: PayableSuppliersStatus | ''
  label: string
}[] = [
  { value: '', label: 'Todos' },
  { value: 'with_balance', label: 'Con saldo' },
  { value: 'settled', label: 'Al día' },
]

export const SORT_OPTIONS: { value: PayableSuppliersSort; label: string }[] = [
  { value: 'recent', label: 'Más recientes' },
  { value: 'oldest_debt', label: 'Deuda más antigua' },
]

export const ACCOUNTS_PAYABLE_TABLE_COLUMNS = [
  'Proveedor',
  'Facturas',
  'Total',
  'Pagado',
  'Saldo',
  'Última compra',
  'Último pago',
  'Deuda más antigua',
  'Estado',
]

export const ACCOUNTS_PAYABLE_HISTORY_TABLE_COLUMNS = ['Fecha', 'Origen', 'Monto', 'Detalle']
