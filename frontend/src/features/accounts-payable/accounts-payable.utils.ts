import type { AccountsPayableHistoryEntry } from './types'
import { formatDateOnly, formatBogotaDate } from '@/lib/format'

export const formatDate = formatDateOnly

// appliedAt (aplicación de saldo a favor) es @db.Timestamptz, un evento real — a diferencia de
// formatDate, este sí se lee en horario Bogotá para mostrar el día en que ocurrió localmente.
export const formatEventDate = formatBogotaDate

// El historial de una CxP mezcla fechas @db.Date (egreso) con un timestamptz real
// (nota_credito_historica → appliedAt) en un mismo campo `date` — el source decide el formateador.
export const formatHistoryDate = (entry: Pick<AccountsPayableHistoryEntry, 'source' | 'date'>) =>
  entry.source === 'nota_credito_historica' ? formatEventDate(entry.date) : formatDate(entry.date)
