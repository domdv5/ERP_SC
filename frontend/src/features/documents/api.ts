import { api } from '@/lib/api'
import type { ApiResponse } from '@/lib/api'
import type {
  VoidDocumentPayload,
  DocumentDetail,
  DocumentListItem,
  DocumentMeta,
  ElectronicInvoice,
  GetDocumentsParams,
  CreateDocumentPayload,
  UpdateDocumentPayload,
  ReleaseItemsPayload,
  ConvertDocumentPayload,
  CreditLimitSummary,
  ConfirmDocumentPayload,
  AvailableCustomerCreditsResponse,
  PendingOfficialPurchasesResponse,
  GetPendingOfficialPurchasesParams,
  MissingStockItem,
} from './types'

export async function getDocuments(
  params?: GetDocumentsParams,
): Promise<{ items: DocumentListItem[]; meta: DocumentMeta }> {
  const response = await api.get<ApiResponse<{ items: DocumentListItem[]; meta: DocumentMeta }>>(
    '/documents',
    { params },
  )
  return response.data.data
}

export async function getMissingStock(id: string): Promise<MissingStockItem[]> {
  const response = await api.get<ApiResponse<MissingStockItem[]>>(`/documents/${id}/missing-stock`)
  return response.data.data
}

export async function getDocument(id: string): Promise<DocumentDetail> {
  const response = await api.get<ApiResponse<DocumentDetail>>(`/documents/${id}`)
  return response.data.data
}

export async function createDocument(payload: CreateDocumentPayload): Promise<DocumentDetail> {
  const response = await api.post<ApiResponse<DocumentDetail>>('/documents', payload)
  return response.data.data
}

export async function updateDocument(
  id: string,
  payload: UpdateDocumentPayload,
): Promise<DocumentDetail> {
  const response = await api.patch<ApiResponse<DocumentDetail>>(`/documents/${id}`, payload)
  return response.data.data
}

// El cuerpo es opcional: solo las ventas POS/COT lo mandan, para aplicar saldos a favor del
// cliente al confirmar. Sin cuerpo, el backend confirma igual que siempre.
export async function confirmDocument(
  id: string,
  payload?: ConfirmDocumentPayload,
): Promise<DocumentDetail> {
  const response = await api.post<ApiResponse<DocumentDetail>>(`/documents/${id}/confirm`, payload)
  return response.data.data
}

export async function retryElectronicInvoice(id: string): Promise<ElectronicInvoice> {
  const response = await api.post<ApiResponse<ElectronicInvoice>>(
    `/documents/${id}/electronic-invoice/retry`,
  )
  return response.data.data
}

export async function voidDocument(
  id: string,
  body: VoidDocumentPayload = {},
): Promise<DocumentDetail> {
  const response = await api.post<ApiResponse<DocumentDetail>>(`/documents/${id}/void`, body)
  return response.data.data
}

export async function duplicateDocument(id: string): Promise<DocumentDetail> {
  const response = await api.post<ApiResponse<DocumentDetail>>(`/documents/${id}/duplicate`)
  return response.data.data
}

// Convierte una preventa confirmada (con cantidad pendiente) en un borrador de venta. La
// reserva de origen recién se descuenta cuando esa venta se confirma.
export async function convertDocument(
  id: string,
  payload: ConvertDocumentPayload,
): Promise<DocumentDetail> {
  const response = await api.post<ApiResponse<DocumentDetail>>(`/documents/${id}/convert`, payload)
  return response.data.data
}

export async function deleteDocument(id: string): Promise<void> {
  await api.delete(`/documents/${id}`)
}

// Cupo de crédito del cliente (para el modo Crédito del checkout). El backend devuelve todo
// en cero si el cliente no existe, así que llamar solo con un cliente ya elegido.
export async function getCreditLimit(customerId: string): Promise<CreditLimitSummary> {
  const response = await api.get<ApiResponse<CreditLimitSummary>>(
    `/documents/customers/${customerId}/credit`,
  )
  return response.data.data
}

// Saldos a favor (de DVV) disponibles y con saldo > 0; distinto de getCreditLimit, que es el cupo de crédito.
export async function getAvailableCustomerCredits(
  customerId: string,
): Promise<AvailableCustomerCreditsResponse> {
  const response = await api.get<ApiResponse<AvailableCustomerCreditsResponse>>(
    `/documents/customers/${customerId}/available-credits`,
  )
  return response.data.data
}

// Bandeja de Administración: CM oficiales confirmadas que aún no tienen compra oficial confirmada.
export async function getPendingOfficialPurchases(
  params?: GetPendingOfficialPurchasesParams,
): Promise<PendingOfficialPurchasesResponse> {
  const response = await api.get<ApiResponse<PendingOfficialPurchasesResponse>>(
    '/documents/official-purchases/pending',
    { params },
  )
  return response.data.data
}

export async function releaseItems(
  id: string,
  payload: ReleaseItemsPayload,
): Promise<DocumentDetail> {
  const response = await api.post<ApiResponse<DocumentDetail>>(
    `/documents/${id}/release-items`,
    payload,
  )
  return response.data.data
}

// Esta ruta no pasa por el envoltorio estándar de la API: responde el PDF directo, por eso es
// la única función del servicio que no desenvuelve la respuesta.
export async function printDocument(id: string): Promise<Blob> {
  const response = await api.get(`/documents/${id}/print`, { responseType: 'blob' })
  return response.data
}
