import type { DocumentType } from '../types'

export type DocumentMetaSection =
  | 'supplierInvoice'
  | 'sourcePurchase'
  | 'officialPurchases'
  | 'refundMethod'
  | 'payments'
  | 'seller'
  | 'receiver'
  | 'brand'
  | 'transferWarehouses'
  | 'warehouse'

export interface DocumentDetailConfig {
  partyLabel: 'Proveedor' | 'Cliente' | 'Tercero'
  // El orden de la lista es el orden en pantalla; cada sección conserva sus propias guardas de datos.
  metaSections: readonly DocumentMetaSection[]
  canDuplicate: boolean
  // Los borradores de venta se editan en el checkout, no en el formulario de documentos.
  editsInCheckout: boolean
}

const DEFAULT_META_SECTIONS: readonly DocumentMetaSection[] = ['payments', 'warehouse']
const SELLER_META_SECTIONS: readonly DocumentMetaSection[] = ['payments', 'seller', 'warehouse']

export const DOCUMENT_DETAIL_BY_TYPE: Record<DocumentType, DocumentDetailConfig> = {
  CM: {
    partyLabel: 'Proveedor',
    metaSections: [
      'brand',
      'supplierInvoice',
      'officialPurchases',
      'payments',
      'receiver',
      'warehouse',
    ],
    canDuplicate: true,
    editsInCheckout: false,
  },
  CMO: {
    partyLabel: 'Proveedor',
    metaSections: ['supplierInvoice', 'sourcePurchase', 'payments', 'warehouse'],
    canDuplicate: false,
    editsInCheckout: false,
  },
  DVC: {
    partyLabel: 'Proveedor',
    metaSections: DEFAULT_META_SECTIONS,
    canDuplicate: false,
    editsInCheckout: false,
  },
  RMDVC: {
    partyLabel: 'Tercero',
    metaSections: DEFAULT_META_SECTIONS,
    canDuplicate: false,
    editsInCheckout: false,
  },
  PE: {
    partyLabel: 'Tercero',
    metaSections: DEFAULT_META_SECTIONS,
    canDuplicate: false,
    editsInCheckout: false,
  },
  EAI: {
    partyLabel: 'Tercero',
    metaSections: DEFAULT_META_SECTIONS,
    canDuplicate: false,
    editsInCheckout: false,
  },
  SAJ: {
    partyLabel: 'Tercero',
    metaSections: DEFAULT_META_SECTIONS,
    canDuplicate: false,
    editsInCheckout: false,
  },
  T: {
    partyLabel: 'Tercero',
    metaSections: ['payments', 'transferWarehouses'],
    canDuplicate: false,
    editsInCheckout: false,
  },
  PV: {
    partyLabel: 'Cliente',
    metaSections: SELLER_META_SECTIONS,
    canDuplicate: false,
    editsInCheckout: false,
  },
  REM: {
    partyLabel: 'Cliente',
    metaSections: SELLER_META_SECTIONS,
    canDuplicate: false,
    editsInCheckout: false,
  },
  POS: {
    partyLabel: 'Tercero',
    metaSections: DEFAULT_META_SECTIONS,
    canDuplicate: false,
    editsInCheckout: true,
  },
  POSO: {
    partyLabel: 'Cliente',
    metaSections: SELLER_META_SECTIONS,
    canDuplicate: false,
    editsInCheckout: true,
  },
  COT: {
    partyLabel: 'Tercero',
    metaSections: DEFAULT_META_SECTIONS,
    canDuplicate: false,
    editsInCheckout: true,
  },
  DVV: {
    partyLabel: 'Cliente',
    metaSections: ['refundMethod', 'payments', 'warehouse'],
    canDuplicate: false,
    editsInCheckout: false,
  },
}
