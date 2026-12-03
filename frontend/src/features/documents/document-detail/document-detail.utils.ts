import { PV_CONVERSION_BADGE } from '../documents.constants'
import type { DocumentDetail } from '../types'
import { daysSince, formatDaysSince } from '@/lib/utils'
import { isReservationType } from './document-detail.rules'

export function getPresaleState(doc: DocumentDetail) {
  const isReservation = isReservationType(doc.type)
  // Bloque de estado de conversión que arma el backend; solo llega en preventas y remisiones, y aun así puede venir vacío.
  const pvConversion = isReservation ? doc.pv?.conversion : undefined
  const conversionBadge =
    pvConversion && pvConversion.status !== 'none' ? PV_CONVERSION_BADGE[pvConversion.status] : null
  // Venta derivada todavía vigente. Mientras exista, el documento no se puede anular ni volver
  // a convertir: se ocultan esos botones y se ofrece un acceso directo a esa venta.
  const activeDerived = pvConversion?.documents.find((derived) => derived.status !== 'voided')
  // Antigüedad solo mientras la reserva sigue abierta: confirmada y sin conversión en curso ni hecha.
  const ageLabel =
    isReservation && doc.status === 'confirmed' && pvConversion?.status === 'none'
      ? formatDaysSince(daysSince(doc.createdAt))
      : null
  return { conversionBadge, activeDerived, ageLabel }
}
