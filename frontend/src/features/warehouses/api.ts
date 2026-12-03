import { api } from '@/lib/api'
import type { ApiResponse } from '@/lib/api'
import type { Bin, WarehouseDetail, WarehouseListItem, WarehouseRecord, Zone } from './types'
import type {
  CreateWarehousePayload,
  UpdateWarehousePayload,
  CreateZonePayload,
  UpdateZonePayload,
  CreateBinPayload,
  UpdateBinPayload,
} from './types'

export async function getWarehouses(): Promise<WarehouseListItem[]> {
  const response = await api.get<ApiResponse<WarehouseListItem[]>>('/warehouses')
  return response.data.data
}

export async function getWarehouse(id: string): Promise<WarehouseDetail | null> {
  const response = await api.get<ApiResponse<WarehouseDetail | null>>(`/warehouses/${id}`)
  return response.data.data
}

export async function createWarehouse(payload: CreateWarehousePayload): Promise<WarehouseRecord> {
  const response = await api.post<ApiResponse<WarehouseRecord>>('/warehouses', payload)
  return response.data.data
}

export async function updateWarehouse(
  id: string,
  payload: UpdateWarehousePayload,
): Promise<WarehouseRecord> {
  const response = await api.patch<ApiResponse<WarehouseRecord>>(`/warehouses/${id}`, payload)
  return response.data.data
}

export async function createZone(warehouseId: string, payload: CreateZonePayload): Promise<Zone> {
  const response = await api.post<ApiResponse<Zone>>(`/warehouses/${warehouseId}/zones`, payload)
  return response.data.data
}

export async function updateZone(
  warehouseId: string,
  zoneId: string,
  payload: UpdateZonePayload,
): Promise<Zone> {
  const response = await api.patch<ApiResponse<Zone>>(
    `/warehouses/${warehouseId}/zones/${zoneId}`,
    payload,
  )
  return response.data.data
}

export async function createBin(
  warehouseId: string,
  zoneId: string,
  payload: CreateBinPayload,
): Promise<Bin> {
  const response = await api.post<ApiResponse<Bin>>(
    `/warehouses/${warehouseId}/zones/${zoneId}/bins`,
    payload,
  )
  return response.data.data
}

export async function updateBin(
  warehouseId: string,
  zoneId: string,
  binId: string,
  payload: UpdateBinPayload,
): Promise<Bin> {
  const response = await api.patch<ApiResponse<Bin>>(
    `/warehouses/${warehouseId}/zones/${zoneId}/bins/${binId}`,
    payload,
  )
  return response.data.data
}
