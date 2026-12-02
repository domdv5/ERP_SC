import { docNumber } from '@/lib/format'
import type { CreditRow } from './types'

export const originLabel = ({ origin }: CreditRow) =>
  origin.kind === 'excedente' || !origin.documentType || !origin.documentNumber
    ? 'Excedente'
    : docNumber(origin.documentType, origin.documentNumber)
