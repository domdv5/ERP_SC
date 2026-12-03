import { api } from '@/lib/api'
import type { ApiResponse } from '@/lib/api'
import type { AccountsPayableDetail, PayableSuppliersResponse, SupplierStatement } from './types'
import type { GetPayableSuppliersParams } from './types'

export async function getPayableSuppliers(
  params?: GetPayableSuppliersParams,
): Promise<PayableSuppliersResponse> {
  const response = await api.get<ApiResponse<PayableSuppliersResponse>>(
    '/accounts-payable/suppliers',
    {
      params,
    },
  )
  return response.data.data
}

export async function getAccountPayable(id: string): Promise<AccountsPayableDetail> {
  const response = await api.get<ApiResponse<AccountsPayableDetail>>(`/accounts-payable/${id}`)
  return response.data.data
}

/** Estado de cuenta de un proveedor: totales, sus CxP y sus saldos a favor con sus aplicaciones. */
export async function getSupplierStatement(supplierId: string): Promise<SupplierStatement> {
  const response = await api.get<ApiResponse<SupplierStatement>>(
    `/accounts-payable/suppliers/${supplierId}/statement`,
  )
  return response.data.data
}
