import { describe, expect, it } from 'vitest'
import { getAvailableToSell } from './products.rules'
import type { ProductListItem } from './types'

const product = (fields: Partial<ProductListItem>) =>
  ({
    stockByWarehouse: [
      { warehouseId: 'store', warehouseName: 'Almacén', quantity: 10, available: 5 },
      { warehouseId: 'warehouse', warehouseName: 'Bodega', quantity: 20, available: 20 },
    ],
    reservedQuantity: 3,
    remisionQuantity: 2,
    availableStock: 25,
    availableToSell: 5,
    ...fields,
  }) as ProductListItem

describe('getAvailableToSell', () => {
  it('no cuenta la Bodega: usa lo vendible del Almacén menos preventa y remisión', () => {
    expect(getAvailableToSell(product({}))).toBe(5)
  })

  it('conserva el negativo cuando lo apartado supera lo del Almacén', () => {
    expect(getAvailableToSell(product({ availableToSell: -4, availableStock: 16 }))).toBe(-4)
  })
})
