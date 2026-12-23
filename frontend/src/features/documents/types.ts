export type {
  AppliedCustomerCredit,
  AvailableCustomerCredit,
  AvailableCustomerCreditsResponse,
  CreditLimitSummary,
  CustomerCredit,
  CustomerCreditApplication,
  DocumentBin,
  DocumentCustomerBranch,
  DocumentDetail,
  DocumentItem,
  DocumentListItem,
  DocumentMeta,
  DocumentPayment,
  DocumentSourceRef,
  DocumentStatus,
  DocumentThirdParty,
  DocumentThirdPartyDetail,
  DocumentType,
  DocumentUser,
  DocumentWarehouse,
  DocumentVoidReason,
  DvvRefundMethod,
  EaiAdjustmentReason,
  MissingStockItem,
  PaymentMethod,
  PendingOfficialPurchase,
  PendingOfficialPurchasesResponse,
  PvConversionStatus,
  PvDerivedDocRef,
  PvStatus,
} from '@contracts/documents'
export type { ElectronicInvoice, ElectronicInvoiceState } from '@contracts/electronic-invoice'
import type {
  CreditLimitSummary,
  DocumentDetail,
  DocumentType,
  DocumentVoidReason,
  DocumentStatus,
  EaiAdjustmentReason,
  DvvRefundMethod,
  PaymentMethod,
} from '@contracts/documents'
import type { ElectronicInvoiceState } from '@contracts/electronic-invoice'

export type DocumentDetailItem = DocumentDetail['documentItems'][number]

// Destino del saldo a favor de una DVV; sale del contrato para no duplicar el union.
export type CreditUsableIn = NonNullable<DocumentDetail['creditUsableIn']>

export interface VoidDocumentPayload {
  reason?: DocumentVoidReason
  reasonOther?: string
}

export interface GetPendingOfficialPurchasesParams {
  page?: number
  limit?: number
  supplierId?: string
  search?: string
  dateFrom?: string
  dateTo?: string
}

export interface GetDocumentsParams {
  page?: number
  limit?: number
  type?: DocumentType
  status?: DocumentStatus
  invoiceState?: ElectronicInvoiceState
  search?: string
  // Buscar preventas activas de un cliente (lo usa el checkout de ventas): trae las preventas
  // confirmadas de ese cliente.
  thirdPartyId?: string
}

export interface CreateDocumentItemPayload {
  productId: string
  quantity: number
  unitCost?: number
  // Solo preventas y remisiones: precio de venta de la línea. Es opcional; si no se envía, el
  // backend usa el precio de venta actual del producto.
  unitPrice?: number
  observaciones?: string
  addedAt?: string
}

export interface CreateDocumentPayload {
  type: DocumentType
  date: string
  thirdPartyId?: string
  // Solo ventas de clientes con sucursales (obligatoria); null al editar la quita.
  customerBranchId?: string | null
  // Solo preventas y remisiones: vendedora responsable, a nivel de documento.
  sellerId?: string
  // Solo compras (CM), obligatorio: quién recibió la mercancía.
  receiverId?: string
  // Solo compras (CM), obligatoria: marca activa del proveedor.
  brandId?: string
  warehouseId?: string
  sourceBinId?: string
  destWarehouseId?: string
  destBinId?: string
  // Solo en entradas por ajuste; la explicación libre es obligatoria solo si el motivo es "otro".
  adjustmentReason?: EaiAdjustmentReason
  // Se manda null explícito (no undefined) cuando el motivo deja de ser "otro": así la clave
  // viaja en el JSON y el backend borra el texto viejo en vez de dejarlo guardado.
  adjustmentReasonOther?: string | null
  notes?: string
  // Solo POS/POSO de contado: deben sumar el total a cobrar al confirmar; al editar reemplaza todas las líneas.
  payments?: { method: PaymentMethod; amount: number }[]
  // Solo DVV, obligatorio: define si deja saldo a favor, es cambio de producto, o devuelve dinero.
  refundMethod?: DvvRefundMethod
  // Solo DVV con saldo a favor, obligatorio ahí; el backend lo rechaza sin valor. No se cambia después.
  creditUsableIn?: CreditUsableIn
  // Solo en creación COT: backend netea la CxC y valida cupo sobre el neto (POS los aplica recién al confirmar).
  customerCredits?: { customerCreditId: string; amount: number }[]
  // Solo CM: el backend rechaza el flag en otros tipos; con true exige supplierInvoiceNumber.
  officialPurchase?: boolean
  // Solo CM oficial y CMO; '' al editar limpia el valor guardado.
  supplierInvoiceNumber?: string
  // Solo CMO: CM oficial confirmada de la que se precargó la compra; null al editar quita el vínculo.
  sourceDocumentId?: string | null
  // Una por formulario abierto: si se reintenta tras un fallo de red, el backend devuelve el documento ya creado.
  idempotencyKey?: string
  items: CreateDocumentItemPayload[]
}

export type UpdateDocumentPayload = Omit<CreateDocumentPayload, 'type' | 'idempotencyKey'>

// Body opcional de confirm, solo POS/COT: aplica saldos a favor del cliente al confirmar.
export interface ConfirmDocumentPayload {
  customerCredits?: { customerCreditId: string; amount: number }[]
}

export interface ConvertDocumentPayload {
  // El backend permite convertir una preventa o remisión confirmada en venta de contado o a crédito.
  targetType: 'POS' | 'COT'
}

// Cuerpo del error "cupo excedido" (al crear, confirmar o convertir una venta a crédito).
// `credit` viaja al lado de `message` en la respuesta, igual que los faltantes del error de stock.
export interface CreditLimitExceededDetail extends CreditLimitSummary {
  requested: number
}

export interface ReleaseDocumentItemPayload {
  documentItemId: string
  quantity: number
}

export interface ReleaseItemsPayload {
  items: ReleaseDocumentItemPayload[]
  notes?: string
}

export interface OfficialLine {
  quantity: number
  unitValue: number
}

export interface OfficialTotals {
  subtotal: number
  taxTotal: number
  total: number
}

export interface ProductRowLike {
  productId?: string
  quantity?: unknown
}
