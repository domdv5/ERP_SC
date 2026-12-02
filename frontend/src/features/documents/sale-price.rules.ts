import { SALE_PRICE_TYPES } from './documents.constants'
import type { DocumentType } from './types'

export function prefillsSalePrice(docType: DocumentType) {
  return SALE_PRICE_TYPES.includes(docType)
}
