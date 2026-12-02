import { api } from '@/lib/api'
import type { ApiResponse } from '@/lib/api'
import type {
  GetOfficialLedgerMovementsParams,
  GetOfficialLedgerParams,
  OfficialLedgerListResponse,
  OfficialLedgerProductDetail,
} from './types'

export async function getOfficialLedger(
  params?: GetOfficialLedgerParams,
): Promise<OfficialLedgerListResponse> {
  const response = await api.get<ApiResponse<OfficialLedgerListResponse>>('/official-ledger', {
    params,
  })
  return response.data.data
}

export async function getOfficialLedgerProduct(
  productId: string,
  params?: GetOfficialLedgerMovementsParams,
): Promise<OfficialLedgerProductDetail> {
  const response = await api.get<ApiResponse<OfficialLedgerProductDetail>>(
    `/official-ledger/products/${productId}`,
    { params },
  )
  return response.data.data
}
