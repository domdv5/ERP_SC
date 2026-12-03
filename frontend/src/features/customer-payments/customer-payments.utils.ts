import { docNumber } from '@/lib/format'
import type { CustomerPaymentOpenCredit } from './types'

export function creditOriginLabel(credit: CustomerPaymentOpenCredit) {
  if (credit.kind === 'excedente' || !credit.sourceDocument) return 'Excedente'
  return `Devolución ${docNumber(credit.sourceDocument.type, credit.sourceDocument.number)}`
}
