import { describe, expect, it } from 'vitest'
import { parseMissingStockError } from './documents.utils'

const apiError = (data: unknown) => ({ response: { data } })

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
