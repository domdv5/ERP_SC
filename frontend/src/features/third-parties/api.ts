import { api } from '@/lib/api'
import type { ApiResponse } from '@/lib/api'
import type { ThirdPartyCreated, ThirdPartyDetail, ThirdPartyListResponse } from './types'
import type {
  CreateThirdPartyPayload,
  CustomerBranchInput,
  GetThirdPartiesParams,
  UpdateThirdPartyPayload,
} from './types'

export async function getThirdParties(
  params?: GetThirdPartiesParams,
): Promise<ThirdPartyListResponse> {
  const response = await api.get<ApiResponse<ThirdPartyListResponse>>('/third-parties', { params })
  return response.data.data
}

export async function getThirdParty(id: string): Promise<ThirdPartyDetail> {
  const response = await api.get<ApiResponse<ThirdPartyDetail>>(`/third-parties/${id}`)
  return response.data.data
}

export async function createThirdParty(
  payload: CreateThirdPartyPayload,
): Promise<ThirdPartyCreated> {
  const response = await api.post<ApiResponse<ThirdPartyCreated>>('/third-parties', payload)
  return response.data.data
}

export async function updateThirdParty(
  id: string,
  payload: UpdateThirdPartyPayload,
): Promise<ThirdPartyDetail> {
  const response = await api.patch<ApiResponse<ThirdPartyDetail>>(`/third-parties/${id}`, payload)
  return response.data.data
}

export async function renameBrand(
  thirdPartyId: string,
  brandId: string,
  name: string,
): Promise<void> {
  await api.patch(`/third-parties/${thirdPartyId}/brands/${brandId}`, { name })
}

export async function updateCustomerBranch(
  thirdPartyId: string,
  branchId: string,
  data: CustomerBranchInput,
): Promise<void> {
  await api.patch(`/third-parties/${thirdPartyId}/branches/${branchId}`, data)
}

export async function deleteThirdParty(id: string): Promise<void> {
  await api.delete(`/third-parties/${id}`)
}

export async function reactivateThirdParty(id: string): Promise<void> {
  await api.post(`/third-parties/${id}/reactivate`)
}
