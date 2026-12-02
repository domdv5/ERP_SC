import type {
  AccountsReceivableHistoryEntry,
  AccountsReceivableStatus,
  ReceivableClientsSort,
  ReceivableClientsStatus,
} from './types'
import type { DocumentType } from '@/features/documents'

export const STATUS_LABELS: Record<AccountsReceivableStatus, { label: string; className: string }> =
  {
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

/** Mapa local de etiquetas: hoy solo COT (venta a crédito) origina una cuenta por cobrar. */
export const DOCUMENT_TYPE_LABELS: Partial<Record<DocumentType, string>> = {
  COT: 'Venta a crédito',
}

// Distingue de un vistazo el origen de cada fila del historial.
export const ORIGIN_BADGE: Record<
  AccountsReceivableHistoryEntry['source'],
  { label: string; className: string }
> = {
  customer_payment: {
    label: 'Recibo de caja',
    className: 'bg-brand-secondary/10 text-brand-secondary',
  },
}

export const ACCOUNTS_RECEIVABLE_STATUS_OPTIONS: {
  value: ReceivableClientsStatus | ''
  label: string
}[] = [
  { value: '', label: 'Todos' },
  { value: 'with_balance', label: 'Con saldo' },
  { value: 'settled', label: 'Al día' },
]

export const SORT_OPTIONS: { value: ReceivableClientsSort; label: string }[] = [
  { value: 'recent', label: 'Más recientes' },
  { value: 'oldest_debt', label: 'Deuda más antigua' },
]

export const ACCOUNTS_RECEIVABLE_TABLE_COLUMNS = [
  'Cliente',
  'Facturas',
  'Total',
  'Pagado',
  'Saldo',
  'Última venta',
  'Último cobro',
  'Deuda más antigua',
  'Estado',
]

export const ACCOUNTS_RECEIVABLE_BRANCH_TABLE_COLUMNS = [
  'Sucursal',
  'Deuda',
  'Pagado',
  'Saldo',
  'Saldo a favor (administración)',
]

export const ACCOUNTS_RECEIVABLE_HISTORY_TABLE_COLUMNS = ['Fecha', 'Origen', 'Monto', 'Detalle']
