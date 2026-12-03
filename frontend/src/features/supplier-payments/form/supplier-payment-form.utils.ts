import { docNumber, formatBogotaDate, formatDateOnly, todayInBogota } from '@/lib/format'
import type { SupplierCreditOrigin } from '../types'
import type { SupplierPaymentFormValues } from './supplier-payment-form.schema'

export const supplierPaymentEmptyValues = (): SupplierPaymentFormValues => ({
  supplierId: '',
  date: todayInBogota(),
  notes: '',
  payables: [],
  credits: [],
  payments: [],
})

// Un excedente no tiene documento de origen: su identidad es el consecutivo EXC
export function getExcessCreditLabel(credit: SupplierCreditOrigin): string | null {
  return credit.kind === 'excedente' && credit.number ? docNumber('EXC', credit.number) : null
}

// El excedente trae su propia fecha (solo día); la nota de DVC usa la de creación
export function formatSupplierCreditDate(credit: SupplierCreditOrigin): string {
  return credit.kind === 'excedente' && credit.date
    ? formatDateOnly(credit.date)
    : formatBogotaDate(credit.createdAt)
}
