import { api } from '@/lib/api'
import type { ApiResponse } from '@/lib/api'
import type { AccountsReceivableDetail, ClientStatement, ReceivableClientsResponse } from './types'
import type { GetReceivableClientsParams } from './types'

export async function getReceivableClients(
  params?: GetReceivableClientsParams,
): Promise<ReceivableClientsResponse> {
  const response = await api.get<ApiResponse<ReceivableClientsResponse>>(
    '/accounts-receivable/clients',
    { params },
  )
  return response.data.data
}

export async function getAccountReceivable(id: string): Promise<AccountsReceivableDetail> {
  const response = await api.get<ApiResponse<AccountsReceivableDetail>>(
    `/accounts-receivable/${id}`,
  )
  return response.data.data
}

export async function getClientStatement(
  clientId: string,
  customerBranchId?: string,
): Promise<ClientStatement> {
  const response = await api.get<ApiResponse<ClientStatement>>(
    `/accounts-receivable/clients/${clientId}/statement`,
    { params: { customerBranchId } },
  )
  return response.data.data
}
