export type {
  CityWithDepartment,
  Customer,
  CustomerBranch,
  CustomerBranchWithCity,
  CustomerDetail,
  Supplier,
  SupplierBrand,
  SupplierDetail,
  TaxRegime,
  ThirdPartyCreated,
  ThirdPartyDetail,
  ThirdPartyListMeta,
  ThirdPartyListResponse,
  ThirdPartyRecord,
  WithholdingAgentType,
} from '@contracts/third-parties'
import type { TaxRegime, ThirdPartyDetail, WithholdingAgentType } from '@contracts/third-parties'
import type { ThirdPartyFormValues } from './form/third-party-form.schema'

// El contrato manda personType/documentType como string; estas son las uniones que acepta el formulario.
export type PersonType = 'natural' | 'juridica'
export type DocumentType = 'CC' | 'NIT' | 'CE' | 'PAS' | 'TI' | 'RC'

export interface CustomerBranchInput {
  name: string
  address?: string
  cityCode?: string
  phone?: string
}

export interface CreateThirdPartyPayload {
  name: string
  personType: PersonType
  documentType: DocumentType
  documentNumber: string
  firstName?: string
  lastName?: string
  email?: string
  phone?: string
  address?: string
  cityCode?: string | null
  ivaResponsible?: boolean | null
  withholdingAgentType?: WithholdingAgentType | null
  taxRegime?: TaxRegime | null
  isSeller?: boolean
  isReceiver?: boolean
  isCustomer?: boolean
  isSupplier?: boolean
  creditLimit?: number
  discount?: number
  sellerId?: string
  internalNumber?: number
  discountNotes?: string
  brands?: string[]
  branches?: CustomerBranchInput[]
}

export type UpdateThirdPartyPayload = Partial<CreateThirdPartyPayload>

export interface GetThirdPartiesParams {
  page?: number
  limit?: number
  search?: string
  isCustomer?: boolean
  isSupplier?: boolean
  isSeller?: boolean
  isReceiver?: boolean
  isActive?: boolean
}

export type ThirdPartyRole = 'customer' | 'supplier' | 'seller' | 'receiver'

export interface ThirdPartyRoleFlags {
  isCustomer?: boolean
  isSupplier?: boolean
  isSeller?: boolean
  isReceiver?: boolean
}

export interface UseThirdPartyFormOptions {
  open: boolean
  onSubmit: (data: ThirdPartyFormValues) => void
  onRenameBrand?: (brandId: string, newName: string) => Promise<void>
  onUpdateBranch?: (branchId: string, data: CustomerBranchInput) => Promise<unknown>
  defaultValues?: ThirdPartyDetail
}
