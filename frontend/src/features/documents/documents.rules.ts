import {
  DOC_TYPE_SELECT_OPTIONS,
  NOT_IN_OPERATION_FORM,
  SALE_PRICE_TYPES,
} from './documents.constants'
import type { DocumentDetail, DocumentDetailItem } from './types'
import { docNumber } from '@/lib/format'

// SAJ/T no guardan costo/subtotal en la línea; se calculan desde el costo promedio del producto
function usesAvgCostFallback(docType: DocumentDetail['type']) {
  return docType === 'SAJ' || docType === 'T'
}

// El borrador POSO no tiene consecutivo: su number (relleno o uno viejo) se reemplaza al confirmar
export function isDraftWithoutNumber(document: Pick<DocumentDetail, 'type' | 'status'>) {
  return document.type === 'POSO' && document.status === 'draft'
}

export function getDocumentLabel(document: Pick<DocumentDetail, 'type' | 'status' | 'number'>) {
  return isDraftWithoutNumber(document) ? 'Borrador' : docNumber(document.type, document.number)
}

export function operationFormTypes(permissions: readonly string[]) {
  return DOC_TYPE_SELECT_OPTIONS.filter(
    (option) =>
      !NOT_IN_OPERATION_FORM.has(option.value) &&
      permissions.includes(`document.create.${option.value}`),
  )
}

// Tipos a precio de venta (misma lista que el backend): la línea guarda el precio y el costo queda en cero
export function calculateItemUnitCost(item: DocumentDetailItem, docType: DocumentDetail['type']) {
  return SALE_PRICE_TYPES.includes(docType)
    ? Number(item.unitPrice)
    : usesAvgCostFallback(docType)
      ? Number(item.product.avgCost)
      : Number(item.unitCost)
}

export function calculateItemSubtotal(item: DocumentDetailItem, docType: DocumentDetail['type']) {
  return !SALE_PRICE_TYPES.includes(docType) && usesAvgCostFallback(docType)
    ? item.quantity * Number(item.product.avgCost)
    : Number(item.subtotal)
}
