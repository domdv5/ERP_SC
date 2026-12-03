import { describe, expect, it } from 'vitest'
import type { DocumentDetailItem } from '../types'
import { calculateItemSubtotal, calculateItemUnitCost } from '../documents.rules'
import {
  calculateCreditsApplied,
  calculateItemsTotal,
  calculateNetPaid,
  calculateTaxTotal,
  getFooterSkipColumns,
  getItemTableColumns,
} from './document-detail.rules'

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

describe('calculateItemsTotal', () => {
  it('suma los subtotales como números aunque lleguen como texto', () => {
    const items = [buildItem({ subtotal: '40000' }), buildItem({ subtotal: '9900' })]
    expect(calculateItemsTotal(items, 'CM')).toBe(49900)
  })

  it('en traslados suma cantidad por costo promedio de cada línea', () => {
    const items = [buildItem({ quantity: 1 }), buildItem({ quantity: 2 })]
    expect(calculateItemsTotal(items, 'T')).toBe(48000)
  })

  it('sin ítems da 0', () => {
    expect(calculateItemsTotal([], 'POS')).toBe(0)
  })
})

describe('calculateCreditsApplied', () => {
  it('suma los montos de saldo a favor aplicados', () => {
    expect(calculateCreditsApplied([{ amount: '49900' }, { amount: '10000' }])).toBe(59900)
  })

  it('sin saldo aplicado da 0', () => {
    expect(calculateCreditsApplied([])).toBe(0)
    expect(calculateCreditsApplied(undefined)).toBe(0)
  })
})

describe('calculateNetPaid', () => {
  it('resta el saldo aplicado al total', () => {
    expect(calculateNetPaid(100000, 59900)).toBe(40100)
  })

  it('nunca baja de 0 aunque el saldo supere el total', () => {
    expect(calculateNetPaid(50000, 60000)).toBe(0)
  })
})

describe('calculateTaxTotal', () => {
  it('solo CMO y POSO muestran IVA', () => {
    expect(calculateTaxTotal('CMO', 19000)).toBe(19000)
    expect(calculateTaxTotal('POSO', '7980')).toBe(7980)
  })

  it('los demás tipos dan 0 aunque traigan un valor', () => {
    expect(calculateTaxTotal('CM', 19000)).toBe(0)
    expect(calculateTaxTotal('POS', 19000)).toBe(0)
  })

  it('sin IVA guardado da 0', () => {
    expect(calculateTaxTotal('CMO', null)).toBe(0)
  })
})

describe('getItemTableColumns', () => {
  it('traslados agregan Observaciones y usan costo', () => {
    expect(getItemTableColumns('T')).toEqual([
      'Código',
      'Descripción',
      'Cantidad',
      'Observaciones',
      'Costo unit.',
      'Subtotal',
    ])
  })

  it('preventas y remisiones agregan Liberado, Convertido y Pendiente con precio', () => {
    const reservationColumns = [
      'Código',
      'Descripción',
      'Cantidad',
      'Liberado',
      'Convertido',
      'Pendiente',
      'Precio unit.',
      'Subtotal',
    ]
    expect(getItemTableColumns('PV')).toEqual(reservationColumns)
    expect(getItemTableColumns('REM')).toEqual(reservationColumns)
  })

  it('ventas muestran precio y compras muestran costo', () => {
    expect(getItemTableColumns('POS')).toEqual([
      'Código',
      'Descripción',
      'Cantidad',
      'Precio unit.',
      'Subtotal',
    ])
    expect(getItemTableColumns('CM')).toEqual([
      'Código',
      'Descripción',
      'Cantidad',
      'Costo unit.',
      'Subtotal',
    ])
  })

  it('CMO y POSO agregan la columna de IVA al final', () => {
    expect(getItemTableColumns('CMO').slice(-1)[0]).toBe('IVA 19%')
    expect(getItemTableColumns('POSO')).toEqual([
      'Código',
      'Descripción',
      'Cantidad',
      'Precio unit.',
      'Subtotal',
      'IVA 19%',
    ])
  })
})

describe('getFooterSkipColumns', () => {
  it('deja el Total alineado bajo la columna de costo o precio', () => {
    expect(getFooterSkipColumns('T')).toBe(4)
    expect(getFooterSkipColumns('PV')).toBe(6)
    expect(getFooterSkipColumns('REM')).toBe(6)
    expect(getFooterSkipColumns('CM')).toBe(3)
    expect(getFooterSkipColumns('POS')).toBe(3)
  })
})
