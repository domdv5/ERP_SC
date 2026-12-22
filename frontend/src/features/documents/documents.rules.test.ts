import { describe, expect, it } from 'vitest'
import type { DocumentDetailItem } from './types'
import { calculateItemSubtotal, calculateItemUnitCost, getDocumentLabel } from './documents.rules'

function buildItem(overrides: Partial<DocumentDetailItem> = {}): DocumentDetailItem {
  return {
    id: 'item-1',
    productId: 'product-1',
    quantity: 2,
    unitPrice: '50000',
    unitCost: '20000',
    subtotal: '40000',
    addedAt: '2026-12-03T10:00:00.000Z',
    taxAmount: null,
    observaciones: null,
    releasedQuantity: 0,
    convertedQuantity: 0,
    product: {
      id: 'product-1',
      code: 'PRD-1',
      description: 'Producto',
      avgCost: '16000',
      unitOfMeasure: 'unidad',
    },
    ...overrides,
  } as DocumentDetailItem
}

describe('calculateItemUnitCost', () => {
  it('en ventas usa el precio de venta de la línea', () => {
    expect(calculateItemUnitCost(buildItem(), 'POS')).toBe(50000)
  })

  it('en salida ajuste y traslado usa el costo promedio del producto', () => {
    expect(calculateItemUnitCost(buildItem(), 'SAJ')).toBe(16000)
    expect(calculateItemUnitCost(buildItem(), 'T')).toBe(16000)
  })

  it('en compras usa el costo guardado en la línea', () => {
    expect(calculateItemUnitCost(buildItem(), 'CM')).toBe(20000)
  })
})

describe('calculateItemSubtotal', () => {
  it('en salida ajuste y traslado multiplica cantidad por costo promedio', () => {
    expect(calculateItemSubtotal(buildItem({ quantity: 3 }), 'SAJ')).toBe(48000)
    expect(calculateItemSubtotal(buildItem({ quantity: 3 }), 'T')).toBe(48000)
  })

  it('en compras y ventas usa el subtotal guardado en la línea', () => {
    expect(calculateItemSubtotal(buildItem({ subtotal: '99800' }), 'CM')).toBe(99800)
    expect(calculateItemSubtotal(buildItem({ subtotal: '99800' }), 'POS')).toBe(99800)
  })
})

describe('getDocumentLabel', () => {
  const placeholder = 'BORR-qwertyuiopasdfghjklzxcvb'

  it('borrador POSO → "Borrador", nunca el relleno', () => {
    expect(getDocumentLabel({ type: 'POSO', status: 'draft', number: placeholder })).toBe(
      'Borrador',
    )
  })

  it('borrador POSO viejo con consecutivo → "Borrador" (toma otro al confirmar)', () => {
    expect(getDocumentLabel({ type: 'POSO', status: 'draft', number: '000012' })).toBe('Borrador')
  })

  it('POSO confirmada o anulada muestra su número', () => {
    expect(getDocumentLabel({ type: 'POSO', status: 'confirmed', number: '004821' })).toBe(
      'POSO-004821',
    )
    expect(getDocumentLabel({ type: 'POSO', status: 'voided', number: '004821' })).toBe(
      'POSO-004821',
    )
  })

  it('el borrador de otro tipo conserva su número', () => {
    expect(getDocumentLabel({ type: 'POS', status: 'draft', number: '000123' })).toBe('POS-000123')
  })
})
