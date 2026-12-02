import { describe, expect, it } from 'vitest'
import { formatSupplierCreditDate, getExcessCreditLabel } from './supplier-payment-form.utils'

const excessCredit = {
  kind: 'excedente' as const,
  number: '12',
  date: '2026-11-20',
  createdAt: '2026-11-27T15:00:00.000Z',
}
const returnCredit = {
  kind: 'devolucion' as const,
  number: null,
  date: null,
  createdAt: '2026-11-27T15:00:00.000Z',
}

describe('getExcessCreditLabel', () => {
  it('un excedente se identifica con su consecutivo EXC', () => {
    expect(getExcessCreditLabel(excessCredit)).toBe('EXC-000012')
  })

  it('una devolución no tiene etiqueta de excedente', () => {
    expect(getExcessCreditLabel(returnCredit)).toBeNull()
  })
})

describe('formatSupplierCreditDate', () => {
  it('el excedente muestra su propia fecha, no la de creación', () => {
    expect(formatSupplierCreditDate(excessCredit)).toBe('20 nov 2026')
  })

  it('la devolución usa la fecha de creación', () => {
    expect(formatSupplierCreditDate(returnCredit)).toBe('27 nov 2026')
  })
})
