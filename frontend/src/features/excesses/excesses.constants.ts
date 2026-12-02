import type { ExcessVoidReason } from '@contracts/excesses'
import type { StatusFilter } from './types'

export const NO_BRANCH = 'none'
export const MAX_VOID_REASON_LENGTH = 500

export const VOID_REASON_LABELS: Record<ExcessVoidReason, string> = {
  valor_mal_digitado: 'Valor mal digitado',
  tercero_equivocado: 'Tercero equivocado',
  otro: 'Otro',
}

export const EXCESSES_STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: '', label: 'Todos los estados' },
  { value: 'available', label: 'Disponible' },
  { value: 'partial', label: 'Usado en parte' },
  { value: 'used', label: 'Usado' },
  { value: 'voided', label: 'Anulado' },
]

export const EXCESSES_TABLE_COLUMNS = [
  'Número',
  'Fecha',
  'Cliente',
  'Sucursal',
  'Valor',
  'Estado',
  'Usado en / motivo',
]

export const VOID_REASON_OPTIONS = Object.entries(VOID_REASON_LABELS) as [
  ExcessVoidReason,
  string,
][]
