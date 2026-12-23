import type { DocumentStatus, DocumentType } from '@/features/documents'
import type { ElectronicInvoiceState } from '@contracts/electronic-invoice'

// Pill de tipo — se usa en el listado y en el encabezado del detalle.
export const DOC_TYPE_BADGE: Record<DocumentType, { label: string; className: string }> = {
  CM: {
    label: 'Compra',
    className: 'bg-blue-100   text-blue-700   dark:bg-blue-500/20   dark:text-blue-400',
  },
  DVC: {
    label: 'Dev. Compra',
    className: 'bg-amber-100  text-amber-700  dark:bg-amber-500/20  dark:text-amber-400',
  },
  EAI: {
    label: 'Entrada Ajuste',
    className: 'bg-teal-100   text-teal-700   dark:bg-teal-500/20   dark:text-teal-400',
  },
  SAJ: {
    label: 'Salida Ajuste',
    className: 'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-400',
  },
  T: {
    label: 'Traslado',
    className: 'bg-purple-100 text-purple-700 dark:bg-purple-500/20 dark:text-purple-400',
  },
  PV: {
    label: 'Preventa',
    className: 'bg-pink-100   text-pink-700   dark:bg-pink-500/20   dark:text-pink-400',
  },
  REM: {
    label: 'Remisión',
    className: 'bg-cyan-100   text-cyan-700   dark:bg-cyan-500/20   dark:text-cyan-400',
  },
  POS: {
    label: 'Venta',
    className: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400',
  },
  COT: {
    label: 'Venta crédito',
    className: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-400',
  },
  DVV: {
    label: 'Dev. Venta',
    className: 'bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-500/20 dark:text-fuchsia-400',
  },
  CMO: {
    label: 'Factura de compra',
    className: 'bg-sky-100    text-sky-700    dark:bg-sky-500/20    dark:text-sky-400',
  },
  RMDVC: {
    label: 'Rem. Dev. Compra',
    className: 'bg-amber-100  text-amber-700  dark:bg-amber-500/20  dark:text-amber-400',
  },
  PE: {
    label: 'Pedido',
    className: 'bg-blue-100   text-blue-700   dark:bg-blue-500/20   dark:text-blue-400',
  },
  POSO: {
    label: 'Factura de venta',
    className: 'bg-lime-100   text-lime-700   dark:bg-lime-500/20   dark:text-lime-400',
  },
}

// Pill de estado — se usa en el listado y en el detalle.
export const DOC_STATUS_BADGE: Record<DocumentStatus, { label: string; className: string }> = {
  draft: {
    label: 'Borrador',
    className: 'bg-gray-100  text-gray-600  dark:bg-gray-500/20  dark:text-gray-400',
  },
  confirmed: {
    label: 'Confirmado',
    className: 'bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-400',
  },
  voided: {
    label: 'Anulado',
    className: 'bg-red-100   text-red-700   dark:bg-red-500/20   dark:text-red-400',
  },
}

// Pill de la factura electrónica: se usa en el listado y en el detalle.
export const INVOICE_STATE_BADGE: Record<
  ElectronicInvoiceState,
  { label: string; className: string }
> = {
  accepted: {
    label: 'Aceptada',
    className: 'bg-green-100  text-green-700  dark:bg-green-500/20  dark:text-green-400',
  },
  rejected: {
    label: 'Rechazada',
    className: 'bg-red-100    text-red-700    dark:bg-red-500/20    dark:text-red-400',
  },
  in_process: {
    label: 'En proceso',
    className: 'bg-amber-100  text-amber-700  dark:bg-amber-500/20  dark:text-amber-400',
  },
  needs_review: {
    label: 'Revisar',
    className: 'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-400',
  },
}
