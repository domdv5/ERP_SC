import { todayInBogota } from '@/lib/format'
import type { SupplierPaymentFormValues } from './supplier-payment-form.schema'

export const emptyDefaults = (): SupplierPaymentFormValues => ({
  supplierId: '',
  date: todayInBogota(),
  notes: '',
  payables: [],
  credits: [],
  payments: [],
})
