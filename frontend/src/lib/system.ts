import type { SystemStatus } from '@contracts/system'
import { api, type ApiResponse } from './api'

export async function getSystemStatus(): Promise<SystemStatus> {
  const res = await api.get<ApiResponse<SystemStatus>>('/system/status')
  return res.data.data
}

export async function setReadOnlyMode(active: boolean): Promise<SystemStatus> {
  const res = await api.post<ApiResponse<SystemStatus>>('/system/read-only/toggle', { active })
  return res.data.data
}

export type { SystemStatus, SystemStatusActivatedBy } from '@contracts/system'
