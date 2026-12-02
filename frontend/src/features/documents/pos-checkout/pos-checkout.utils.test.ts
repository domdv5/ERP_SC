import { describe, expect, it } from 'vitest'
import { suggestCreditAmounts } from '@/lib/credit-application'
import type { AvailableCustomerCredit } from '../types'
import { parseCreditLimitError, toNumericCredits } from './pos-checkout.utils'

const apiError = (data: unknown) => ({ response: { data } })

describe('parseCreditLimitError', () => {
  const credit = { creditLimit: 1000, usedCredit: 800, availableCredit: 200 }

  it('devuelve el objeto credit si los tres montos son numéricos', () => {
    expect(parseCreditLimitError(apiError({ message: 'x', credit }))).toEqual(credit)
  })

  it('acepta montos en 0', () => {
    const zero = { creditLimit: 0, usedCredit: 0, availableCredit: 0 }
    expect(parseCreditLimitError(apiError({ credit: zero }))).toEqual(zero)
  })

  it('conserva campos extra de credit', () => {
    const withExtra = { ...credit, extra: 1 }
    expect(parseCreditLimitError(apiError({ credit: withExtra }))).toBe(withExtra)
  })

  it('un monto faltante o no numérico → null', () => {
    expect(
      parseCreditLimitError(apiError({ credit: { creditLimit: 1, usedCredit: 1 } })),
    ).toBeNull()
    expect(
      parseCreditLimitError(apiError({ credit: { ...credit, availableCredit: '200' } })),
    ).toBeNull()
  })

  it('credit ausente, null o no objeto → null', () => {
    expect(parseCreditLimitError(apiError({ message: 'x' }))).toBeNull()
    expect(parseCreditLimitError(apiError({ credit: null }))).toBeNull()
    expect(parseCreditLimitError(apiError({ credit: 5 }))).toBeNull()
  })
})

describe('toNumericCredits', () => {
  const credit = (id: string, balance: string): AvailableCustomerCredit => ({
    id,
    amount: balance,
    balance,
    status: 'available',
    createdAt: '2026-11-01T00:00:00.000Z',
    sourceDocument: null,
  })

  it('convierte el saldo Decimal (string) a número y el reparto suma bien', () => {
    const credits = toNumericCredits([credit('a', '1500.00'), credit('b', '2000.50')])
    expect(credits.map((credit) => credit.balance)).toEqual([1500, 2000.5])
    const applied = suggestCreditAmounts(credits, 4000)
    expect(applied).toEqual([
      { id: 'a', amount: 1500 },
      { id: 'b', amount: 2000.5 },
    ])
    expect(applied.reduce((sum, credit) => sum + credit.amount, 0)).toBe(3500.5)
  })
})
