import { getDocument, getDocuments } from './api'
import type { DocumentDetail, DocumentItem, MissingStockItem } from './types'

// ─── preventa pendiente (conversión PV → POS) ─────────────────────────────────

// Misma fórmula que usa el backend para decidir si una preventa todavía tiene reserva activa
export function getPendingQuantity(
  item: Pick<DocumentItem, 'quantity'> &
    Partial<Pick<DocumentItem, 'releasedQuantity' | 'convertedQuantity'>>,
): number {
  return item.quantity - (item.releasedQuantity ?? 0) - (item.convertedQuantity ?? 0)
}

export function hasPendingItems(doc: Pick<DocumentDetail, 'documentItems'>): boolean {
  return doc.documentItems.some((item) => getPendingQuantity(item) > 0)
}

// El listado no trae las líneas, así que se pide el detalle de cada candidata para calcular el pendiente
export async function findActivePendingPreventa(
  thirdPartyId: string,
): Promise<DocumentDetail | null> {
  const { items } = await getDocuments({
    type: 'PV',
    status: 'confirmed',
    thirdPartyId,
    limit: 10,
  })
  if (items.length === 0) return null

  const details = await Promise.all(items.map((item) => getDocument(item.id)))
  return details.find(hasPendingItems) ?? null
}

// ─── 409 de stock insuficiente (POST /documents/:id/confirm, solo POS) ────────

export function parseMissingStockError(err: unknown): MissingStockItem[] | null {
  const data = (err as { response?: { data?: unknown } })?.response?.data
  if (typeof data !== 'object' || data === null) return null
  const missingStock = (data as { missingStock?: unknown }).missingStock
  return Array.isArray(missingStock) ? (missingStock as MissingStockItem[]) : null
}
