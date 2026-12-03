import type {
  CreditDetailItem,
  CreditThirdPartyHeader,
  CustomerCreditDetailItem,
} from '@contracts/credits'

export type CreditsTab = 'clientes' | 'proveedores'

export type CreditRow = CreditDetailItem &
  Partial<Pick<CustomerCreditDetailItem, 'usableIn' | 'branchName'>>

export interface CreditsDetailData {
  header: CreditThirdPartyHeader
  credits: CreditRow[]
}

export type CreditsParty = 'customers' | 'suppliers'

export interface GetCreditsParams {
  search?: string
  onlyAvailable?: boolean
  page?: number
  limit?: number
}
