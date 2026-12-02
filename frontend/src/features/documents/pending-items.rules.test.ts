import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { DocumentDetail } from './types'

vi.mock('./api', () => ({
  getDocument: vi.fn(),
  getDocuments: vi.fn(),
}))

import { getDocument, getDocuments } from './api'
import {
  findActivePendingPreventa,
  getPendingQuantity,
  hasPendingItems,
  parseMissingStockError,
} from './pending-items.rules'

const apiError = (data: unknown) => ({ response: { data } })

describe('getPendingQuantity', () => {
  it('cantidad menos liberada menos convertida', () => {
    expect(getPendingQuantity({ quantity: 10, releasedQuantity: 3, convertedQuantity: 2 })).toBe(5)
  })

  it('liberada y convertida undefined cuentan como 0', () => {
    expect(
      getPendingQuantity({
        quantity: 10,
        releasedQuantity: undefined,
        convertedQuantity: undefined,
      }),
    ).toBe(10)
    expect(getPendingQuantity({ quantity: 10 } as never)).toBe(10)
  })

  it('totalmente consumida → 0', () => {
    expect(getPendingQuantity({ quantity: 4, releasedQuantity: 1, convertedQuantity: 3 })).toBe(0)
  })

  it('puede dar negativo si liberada + convertida pasan la cantidad (sin tope)', () => {
    expect(getPendingQuantity({ quantity: 4, releasedQuantity: 3, convertedQuantity: 3 })).toBe(-2)
  })
})

describe('hasPendingItems', () => {
  const item = (quantity: number, releasedQuantity = 0, convertedQuantity = 0) => ({
    quantity,
    releasedQuantity,
    convertedQuantity,
  })
  const doc = (...items: ReturnType<typeof item>[]) =>
    ({ documentItems: items }) as unknown as Pick<DocumentDetail, 'documentItems'>

  it('sin líneas → false', () => {
    expect(hasPendingItems(doc())).toBe(false)
  })

  it('todas consumidas → false', () => {
    expect(hasPendingItems(doc(item(2, 2), item(5, 2, 3)))).toBe(false)
  })

  it('basta una línea con pendiente > 0 → true', () => {
    expect(hasPendingItems(doc(item(2, 2), item(5, 2, 2)))).toBe(true)
  })

  it('pendiente negativo no cuenta como pendiente', () => {
    expect(hasPendingItems(doc(item(1, 2, 2)))).toBe(false)
  })
})

describe('findActivePendingPreventa', () => {
  const detail = (id: string, quantity: number, converted = 0) =>
    ({
      id,
      documentItems: [{ quantity, releasedQuantity: 0, convertedQuantity: converted }],
    }) as unknown as DocumentDetail

  beforeEach(() => {
    vi.mocked(getDocuments).mockReset()
    vi.mocked(getDocument).mockReset()
  })

  it('sin candidatas → null y no pide detalles', async () => {
    vi.mocked(getDocuments).mockResolvedValue({ items: [], meta: {} } as never)
    expect(await findActivePendingPreventa('cust-1')).toBeNull()
    expect(getDocument).not.toHaveBeenCalled()
  })

  it('devuelve la primera con pendiente, en el orden del listado', async () => {
    vi.mocked(getDocuments).mockResolvedValue({
      items: [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
      meta: {},
    } as never)
    vi.mocked(getDocument).mockImplementation(async (id: string) =>
      id === 'a' ? detail('a', 2, 2) : detail(id, 2),
    )
    const found = await findActivePendingPreventa('cust-1')
    expect(found?.id).toBe('b')
    expect(getDocument).toHaveBeenCalledTimes(3)
  })

  it('ninguna con pendiente → null', async () => {
    vi.mocked(getDocuments).mockResolvedValue({ items: [{ id: 'a' }], meta: {} } as never)
    vi.mocked(getDocument).mockResolvedValue(detail('a', 2, 2))
    expect(await findActivePendingPreventa('cust-1')).toBeNull()
  })
})

describe('parseMissingStockError', () => {
  const missing = [{ productId: 'p1', code: 'A-1', requested: 5, available: 2 }]

  it('devuelve el arreglo missingStock de response.data', () => {
    expect(parseMissingStockError(apiError({ message: 'x', missingStock: missing }))).toEqual(
      missing,
    )
  })

  it('arreglo vacío también se devuelve (no es null)', () => {
    expect(parseMissingStockError(apiError({ missingStock: [] }))).toEqual([])
  })

  it('missingStock que no es arreglo → null', () => {
    expect(parseMissingStockError(apiError({ missingStock: 'x' }))).toBeNull()
    expect(parseMissingStockError(apiError({ missingStock: {} }))).toBeNull()
  })

  it('sin missingStock → null', () => {
    expect(parseMissingStockError(apiError({ message: 'x' }))).toBeNull()
  })
})
