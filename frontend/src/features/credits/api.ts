import type {
  CreditListResponse,
  CustomerCreditsDetail,
  SupplierCreditsDetail,
} from '@contracts/credits'
import { api } from '@/lib/api'
import type { ApiResponse } from '@/lib/api'
import type { CreditsParty, GetCreditsParams } from './types'

export async function getCredits(
  party: CreditsParty,
  params: GetCreditsParams,
): Promise<CreditListResponse> {
  const response = await api.get<ApiResponse<CreditListResponse>>(`/credits/${party}`, {
    // Apagado se omite el parámetro: el backend solo lo lee cuando viene "true"
    params: { ...params, onlyAvailable: params.onlyAvailable ? true : undefined },
  })
  return response.data.data
}

export async function getCustomerCredits(id: string): Promise<CustomerCreditsDetail> {
  const response = await api.get<ApiResponse<CustomerCreditsDetail>>(`/credits/customers/${id}`)
  return response.data.data
}

export async function getSupplierCredits(id: string): Promise<SupplierCreditsDetail> {
  const response = await api.get<ApiResponse<SupplierCreditsDetail>>(`/credits/suppliers/${id}`)
  return response.data.data
}
