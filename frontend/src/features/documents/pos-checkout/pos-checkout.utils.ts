import type { AvailableCustomerCredit, CreditLimitExceededDetail, DocumentType } from '../types'

// Sustantivo del documento de origen para el aviso de conversión: preventa o remisión.
export const sourceTypeLabel = (type: DocumentType) => (type === 'REM' ? 'remisión' : 'preventa')

// El saldo llega como string (Decimal); se pasa a número una sola vez aquí para que todo el reparto sume números.
export function toNumericCredits(credits: AvailableCustomerCredit[]) {
  return credits.map((credit) => ({
    id: credit.id,
    balance: Number(credit.balance),
    sourceDocument: credit.sourceDocument,
  }))
}

// Igual que missingStock: el backend responde { message, credit }, credit al lado de message
export function parseCreditLimitError(error: unknown): CreditLimitExceededDetail | null {
  const data = (error as { response?: { data?: unknown } })?.response?.data
  if (typeof data !== 'object' || data === null) return null
  const credit = (data as { credit?: unknown }).credit
  if (typeof credit !== 'object' || credit === null) return null
  const creditRecord = credit as Record<string, unknown>
  if (
    typeof creditRecord.creditLimit !== 'number' ||
    typeof creditRecord.usedCredit !== 'number' ||
    typeof creditRecord.availableCredit !== 'number'
  ) {
    return null
  }
  return credit as CreditLimitExceededDetail
}
