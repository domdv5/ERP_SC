import { api } from '@/lib/api'
import type { ApiResponse } from '@/lib/api'
import type {
  SupplierPayment,
  SupplierPaymentListResponse,
  GetSupplierPaymentsParams,
  SupplierPaymentOpenItems,
  CreateSupplierPaymentPayload,
  SupplierPaymentVoidReason,
} from './types'

export async function getSupplierPayments(
  params?: GetSupplierPaymentsParams,
): Promise<SupplierPaymentListResponse> {
  const response = await api.get<ApiResponse<SupplierPaymentListResponse>>('/supplier-payments', {
    params,
  })
  return response.data.data
}

export async function getSupplierPayment(id: string): Promise<SupplierPayment> {
  const response = await api.get<ApiResponse<SupplierPayment>>(`/supplier-payments/${id}`)
  return response.data.data
}

/** CxP abiertas y saldos a favor disponibles de un proveedor, para armar un nuevo egreso. */
export async function getSupplierPaymentOpenItems(
  supplierId: string,
): Promise<SupplierPaymentOpenItems> {
  const response = await api.get<ApiResponse<SupplierPaymentOpenItems>>(
    `/supplier-payments/suppliers/${supplierId}/open-items`,
  )
  return response.data.data
}

export async function createSupplierPayment(
  payload: CreateSupplierPaymentPayload,
): Promise<SupplierPayment> {
  const response = await api.post<ApiResponse<SupplierPayment>>('/supplier-payments', payload)
  return response.data.data
}

export async function voidSupplierPayment(
  id: string,
  reason: SupplierPaymentVoidReason,
  reasonOther?: string,
): Promise<SupplierPayment> {
  const response = await api.post<ApiResponse<SupplierPayment>>(`/supplier-payments/${id}/void`, {
    reason,
    reasonOther,
  })
  return response.data.data
}
