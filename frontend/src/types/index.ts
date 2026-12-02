export type { Department } from './location.types'
export type { City } from './location.types'
export type {
  DocumentType,
  DocumentStatus,
  DocumentVoidReason,
  DocumentListItem,
  DocumentDetail,
  DocumentItem,
  DocumentMeta,
  DocumentWarehouse,
  DocumentThirdParty,
  DocumentUser,
  DocumentBin,
  DocumentSourceRef,
  GetDocumentsParams,
  CreateDocumentPayload,
  UpdateDocumentPayload,
  CreateDocumentItemPayload,
  ReleaseItemsPayload,
  ReleaseDocumentItemPayload,
} from './document.types'
export { DOCUMENT_VOID_REASON_LABELS, DOCUMENT_VOID_REASONS_BY_TYPE } from './document.types'
export type { SystemStatus, SystemStatusActivatedBy } from './system.types'

export interface ApiResponse<T> {
  success: boolean
  data: T
  message?: string
}

export interface JwtPayload {
  sub: number
  name: string
  username: string
  permissions: string[]
  roles: string[]
}

export interface User {
  id: number
  name: string
  username: string
  permissions: string[]
  roles: string[]
}
