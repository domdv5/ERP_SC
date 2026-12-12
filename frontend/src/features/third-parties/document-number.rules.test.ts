import { describe, expect, it } from 'vitest'
import { calculateVerificationDigit } from './document-number.rules'

describe('calculateVerificationDigit', () => {
  it.each([
    ['70695497', 3],
    ['890942766', 4],
    ['15', 0],
    ['4', 1],
    ['8', 9],
    ['9100001111', 5],
    ['1234567891', 1],
    ['123456789012345', 2],
  ])('NIT %s → dígito %i', (nit, expectedDigit) => {
    expect(calculateVerificationDigit(nit)).toBe(expectedDigit)
  })
})
