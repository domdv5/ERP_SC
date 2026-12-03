import { todayInBogota } from '@/lib/format'
import type { CustomerPaymentFormValues } from './customer-payment-form.schema'

export const customerPaymentEmptyValues = (): CustomerPaymentFormValues => ({
  clientId: '',
  customerBranchId: '',
  date: todayInBogota(),
  notes: '',
  receivables: [],
  payments: [],
  hasDiscount: false,
  discountReason: '',
  discountAmount: 0,
  credits: [],
})
