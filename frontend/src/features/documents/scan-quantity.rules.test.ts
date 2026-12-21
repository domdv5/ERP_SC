import { describe, expect, it } from 'vitest'
import { parseScanQuantity } from './scan-quantity.rules'

describe('parseScanQuantity', () => {
  it('acepta números enteros del 1 al 9.999', () => {
    expect(parseScanQuantity('12')).toBe(12)
    expect(parseScanQuantity('1')).toBe(1)
    expect(parseScanQuantity('9999')).toBe(9999)
  })

  it('el campo vacío vale 1', () => {
    expect(parseScanQuantity('')).toBe(1)
    expect(parseScanQuantity('  ')).toBe(1)
  })

  it('rechaza 0, más de 9.999 y decimales', () => {
    expect(parseScanQuantity('0')).toBeNull()
    expect(parseScanQuantity('10000')).toBeNull()
    expect(parseScanQuantity('1.5')).toBeNull()
  })

  it('rechaza un código de producto leído por error en el campo', () => {
    expect(parseScanQuantity('EB685911')).toBeNull()
    expect(parseScanQuantity('685911')).toBeNull()
  })
})
