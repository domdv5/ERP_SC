import type {
  UseFieldArrayReplace,
  UseFormGetValues,
  UseFormReset,
  UseFormSetValue,
  UseFormWatch,
} from 'react-hook-form'
import type { StockByWarehouse } from '@/features/products'
import type { DocumentSourceRef, DocumentType } from '../types'
import type { DocumentFormValues } from './document-form.schema'
import type { DocumentParties } from './hooks/useDocumentParties'

export type ScannedProductInfo = Record<
  string,
  {
    avgCost: number
    unitOfMeasure: 'unidad' | 'docena'
    availableToSell?: number
    stockByWarehouse?: StockByWarehouse[]
  }
>

export interface BuildDocumentPayloadOptions {
  needsCustomer: boolean
  hasBranches: boolean
  isEditing: boolean
}

export interface UseExistingDocumentArgs {
  id: string | undefined
  isEditing: boolean
  reset: UseFormReset<DocumentFormValues>
  parties: DocumentParties
  setSourceRef: (ref: DocumentSourceRef | null) => void
  setScannedProductInfo: (info: ScannedProductInfo) => void
}

export interface UseOfficialPurchasePrefillArgs {
  isEditing: boolean
  docType: DocumentFormValues['type']
  fromCMId: string | null
  setValue: UseFormSetValue<DocumentFormValues>
  replace: UseFieldArrayReplace<DocumentFormValues, 'items'>
  parties: DocumentParties
  setSourceRef: (ref: DocumentSourceRef | null) => void
  setScannedProductInfo: (info: ScannedProductInfo) => void
}

export interface UseProductRowParams {
  index: number
  docType: DocumentType
  onRemove: () => void
  setValue: UseFormSetValue<DocumentFormValues>
  watch: UseFormWatch<DocumentFormValues>
  getValues: UseFormGetValues<DocumentFormValues>
  initialAvgCost?: number
  initialUnitOfMeasure?: 'unidad' | 'docena'
  initialAvailableToSell?: number
  initialStockByWarehouse?: StockByWarehouse[]
  supplierBrandIds?: string[]
}

export interface SupplierBrandOption {
  id: string
  name: string
}

export interface UseSaveDocumentArgs {
  id: string | undefined
  isEditing: boolean
  needsCustomer: boolean
  customerBranchCount: number
  isLoadingBranches: boolean
}
