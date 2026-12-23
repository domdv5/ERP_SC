import { PV_CONVERSION_BADGE, SALE_PRICE_TYPES } from '../documents.constants'
import { calculateItemSubtotal } from '../documents.rules'
import type {
  DocumentDetail,
  DocumentDetailItem,
  DocumentType,
  ElectronicInvoiceState,
} from '../types'
import { daysSince, formatDaysSince } from '@/lib/utils'

const FAST_REFRESH_MS = 5_000
const SLOW_REFRESH_MS = 30_000
const SLOW_REFRESH_AFTER_MS = 2 * 60_000

export function getInvoiceRefreshInterval(
  state: ElectronicInvoiceState | undefined,
  waitedMs: number,
): number | false {
  if (state !== 'in_process') return false
  return waitedMs > SLOW_REFRESH_AFTER_MS ? SLOW_REFRESH_MS : FAST_REFRESH_MS
}

// CMO: valores sin IVA; POSO: precio con IVA y subtotal/IVA separados por línea; IVA 19% guardado aparte; no mueven inventario ni cuentas.
export function isOfficialType(docType: DocumentType) {
  return docType === 'CMO' || docType === 'POSO'
}

// PV/REM comparten mecánica de reserva/conversión: columnas Liberado/Pendiente, panel "Liberar Stock", chip de conversión.
export function isReservationType(docType: DocumentType) {
  return docType === 'PV' || docType === 'REM'
}

// El subtotal llega como texto; sin Number(), desde la 2ª línea la suma concatena en vez de sumar.
export function calculateItemsTotal(items: readonly DocumentDetailItem[], docType: DocumentType) {
  return items.reduce((sum, item) => sum + Number(calculateItemSubtotal(item, docType)), 0)
}

export function calculateCreditsApplied(appliedCredits: readonly { amount: string }[] | undefined) {
  return appliedCredits?.reduce((sum, credit) => sum + Number(credit.amount), 0) ?? 0
}

export function calculateNetPaid(itemsTotal: number, creditsApplied: number) {
  return Math.max(itemsTotal - creditsApplied, 0)
}

export function calculateTaxTotal(docType: DocumentType, taxTotal: number | string | null) {
  return isOfficialType(docType) ? Number(taxTotal ?? 0) : 0
}

export function getItemTableColumns(docType: DocumentType) {
  const costColumn = SALE_PRICE_TYPES.includes(docType) ? 'Precio unit.' : 'Costo unit.'
  // Nota de talla por línea: solo traslados, donde un mismo producto se reparte en varios bultos.
  const baseColumns =
    docType === 'T'
      ? ['Código', 'Descripción', 'Cantidad', 'Observaciones', costColumn, 'Subtotal']
      : isReservationType(docType)
        ? [
            'Código',
            'Descripción',
            'Cantidad',
            'Liberado',
            'Convertido',
            'Pendiente',
            costColumn,
            'Subtotal',
          ]
        : ['Código', 'Descripción', 'Cantidad', costColumn, 'Subtotal']
  return isOfficialType(docType) ? [...baseColumns, 'IVA 19%'] : baseColumns
}

// Celdas vacías del pie antes del "Total", para alinearlo bajo la columna de costo o precio.
export function getFooterSkipColumns(docType: DocumentType) {
  return docType === 'T' ? 4 : isReservationType(docType) ? 6 : 3
}

export function getReservationState(doc: DocumentDetail) {
  const isReservation = isReservationType(doc.type)
  // Bloque de estado de conversión que arma el backend; solo llega en preventas y remisiones, y aun así puede venir vacío.
  const conversion = isReservation ? doc.pv?.conversion : undefined
  const conversionBadge =
    conversion && conversion.status !== 'none' ? PV_CONVERSION_BADGE[conversion.status] : null
  // Mientras haya una venta derivada vigente no se puede anular ni volver a convertir.
  const activeDerivedSale = conversion?.documents.find((derived) => derived.status !== 'voided')
  // Antigüedad solo mientras la reserva sigue abierta: confirmada y sin conversión en curso ni hecha.
  const ageLabel =
    isReservation && doc.status === 'confirmed' && conversion?.status === 'none'
      ? formatDaysSince(daysSince(doc.createdAt))
      : null
  return { conversionBadge, activeDerivedSale, ageLabel }
}
