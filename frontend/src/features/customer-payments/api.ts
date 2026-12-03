import { api } from '@/lib/api'
import type { ApiResponse } from '@/lib/api'
import type {
  CustomerPayment,
  CustomerPaymentListResponse,
  GetCustomerPaymentsParams,
  CustomerPaymentOpenItems,
  CreateCustomerPaymentPayload,
  CustomerPaymentVoidReason,
} from './types'

export async function getCustomerPayments(
  params?: GetCustomerPaymentsParams,
): Promise<CustomerPaymentListResponse> {
  const response = await api.get<ApiResponse<CustomerPaymentListResponse>>('/customer-payments', {
    params,
  })
  return response.data.data
}

export async function getCustomerPayment(id: string): Promise<CustomerPayment> {
  const response = await api.get<ApiResponse<CustomerPayment>>(`/customer-payments/${id}`)
  return response.data.data
}

/** CxC abiertas de un cliente; `customerBranchId` = id de sucursal o 'none' (facturas sin sucursal). */
export async function getCustomerPaymentOpenItems(
  clientId: string,
  customerBranchId?: string,
): Promise<CustomerPaymentOpenItems> {
  const response = await api.get<ApiResponse<CustomerPaymentOpenItems>>(
    `/customer-payments/clients/${clientId}/open-items`,
    { params: customerBranchId ? { customerBranchId } : undefined },
  )
  return response.data.data
}

export async function createCustomerPayment(
  payload: CreateCustomerPaymentPayload,
): Promise<CustomerPayment> {
  const response = await api.post<ApiResponse<CustomerPayment>>('/customer-payments', payload)
  return response.data.data
}

export async function voidCustomerPayment(
  id: string,
  reason: CustomerPaymentVoidReason,
  reasonOther?: string,
): Promise<CustomerPayment> {
  const response = await api.post<ApiResponse<CustomerPayment>>(`/customer-payments/${id}/void`, {
    reason,
    reasonOther,
  })
  return response.data.data
}
