import { formatBogotaDate } from '@/lib/format'
import type { InventoryCaseCause, InventoryCaseMovement } from './types'
import { CAUSE_LABELS, MOVEMENT_LABELS } from './inventory-cases.constants'

export const getCauseLabel = (cause: InventoryCaseCause) => CAUSE_LABELS[cause]

// El traslado se parte en entrada/salida según el signo de la cantidad.
export function getMovementLabel(
  movement: Pick<InventoryCaseMovement, 'movementType' | 'quantity'>,
) {
  if (movement.movementType === 'transfer') {
    return movement.quantity >= 0 ? 'Traslado entrada' : 'Traslado salida'
  }
  return MOVEMENT_LABELS[movement.movementType] ?? movement.movementType
}

export function formatSignedQuantity(quantity: number) {
  if (quantity > 0) return `+${quantity}`
  if (quantity < 0) return `−${Math.abs(quantity)}`
  return '0'
}

export const formatDateTime = (iso: string) =>
  `${formatBogotaDate(iso)} · ${new Date(iso).toLocaleTimeString('es-CO', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'America/Bogota',
  })}`

export const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('es-CO', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'America/Bogota',
  })

export const formatUnits = (units: number) => units.toLocaleString('es-CO')
export const formatPercent = (part: number, whole: number) =>
  whole === 0 ? '0%' : `${Math.round((part / whole) * 100)}%`
