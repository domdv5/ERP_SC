import { api } from '@/lib/api'
import type { ApiResponse } from '@/lib/api'
import type {
  CloseInventoryCasePayload,
  GetInventoryCaseReportParams,
  GetInventoryCasesParams,
  InventoryCaseDetail,
  InventoryCaseListResponse,
  InventoryCaseOpenCount,
  InventoryCaseReport,
  InventoryCaseWarehouse,
} from './types'

export async function getInventoryCases(
  params: GetInventoryCasesParams,
): Promise<InventoryCaseListResponse> {
  const response = await api.get<ApiResponse<InventoryCaseListResponse>>('/inventory-cases', {
    params,
  })
  return response.data.data
}

export async function getInventoryCaseOpenCount(): Promise<InventoryCaseOpenCount> {
  const response = await api.get<ApiResponse<InventoryCaseOpenCount>>('/inventory-cases/open-count')
  return response.data.data
}

export async function getInventoryCase(id: string): Promise<InventoryCaseDetail> {
  const response = await api.get<ApiResponse<InventoryCaseDetail>>(`/inventory-cases/${id}`)
  return response.data.data
}

export async function closeInventoryCase(
  id: string,
  payload: CloseInventoryCasePayload,
): Promise<InventoryCaseDetail> {
  const response = await api.post<ApiResponse<InventoryCaseDetail>>(
    `/inventory-cases/${id}/close`,
    payload,
  )
  return response.data.data
}

export async function reopenInventoryCase(id: string): Promise<InventoryCaseDetail> {
  const response = await api.post<ApiResponse<InventoryCaseDetail>>(`/inventory-cases/${id}/reopen`)
  return response.data.data
}

export async function getInventoryCaseReport(
  params: GetInventoryCaseReportParams,
): Promise<InventoryCaseReport> {
  const response = await api.get<ApiResponse<InventoryCaseReport>>('/inventory-cases/report', {
    params,
  })
  return response.data.data
}

export async function getInventoryCaseWarehouses(): Promise<InventoryCaseWarehouse[]> {
  const response = await api.get<ApiResponse<InventoryCaseWarehouse[]>>(
    '/inventory-cases/warehouses',
  )
  return response.data.data
}
