export type {
  SupplierPayment,
  SupplierPaymentAllocation,
  SupplierPaymentAllocationAccountPayable,
  SupplierPaymentCredit,
  SupplierPaymentCreditApplication,
  SupplierPaymentListItem,
  SupplierPaymentListMeta,
  SupplierPaymentListResponse,
  SupplierPaymentOpenItems,
  SupplierPaymentOpenPayable,
  SupplierPaymentMethodLine,
  TreasuryPaymentMethod,
  SupplierPaymentVoidReason,
} from '@contracts/supplier-payments'
import type { SupplierPaymentCredit, TreasuryPaymentMethod } from '@contracts/supplier-payments'

export interface GetSupplierPaymentsParams {
  page?: number
  limit?: number
  supplierId?: string
  dateFrom?: string
  dateTo?: string
  number?: string
}

export interface CreateSupplierPaymentPayablePayload {
  accountPayableId: string
  amount: number
}

export interface CreateSupplierPaymentCreditPayload {
  supplierCreditId: string
  amount: number
}

export interface CreateSupplierPaymentMethodPayload {
  method: TreasuryPaymentMethod
  amount: number
  reference?: string
  bank?: string
}

export interface CreateSupplierPaymentPayload {
  supplierId: string
  date?: string
  notes?: string
  idempotencyKey: string
  payables: CreateSupplierPaymentPayablePayload[]
  credits?: CreateSupplierPaymentCreditPayload[]
  payments?: CreateSupplierPaymentMethodPayload[]
}

export type SupplierCreditOrigin = Pick<
  SupplierPaymentCredit,
  'kind' | 'number' | 'date' | 'createdAt'
>
