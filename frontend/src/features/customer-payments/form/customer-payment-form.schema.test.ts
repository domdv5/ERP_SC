import { describe, expect, it } from 'vitest'
import { formatCOP } from '@/lib/format'
import {
  customerPaymentFormSchema,
  type CustomerPaymentFormValues,
} from './customer-payment-form.schema'

const form = (overrides: Partial<CustomerPaymentFormValues>): CustomerPaymentFormValues => ({
  clientId: 'c1',
  customerBranchId: 'none',
  date: '2026-10-30',
  receivables: [{ accountReceivableId: 'ar1', balance: 100000, selected: true, amount: 100000 }],
  payments: [{ method: 'efectivo_oficina', amount: 90000 }],
  hasDiscount: true,
  discountReason: 'oferta',
  discountAmount: 10000,
  credits: [],
  ...overrides,
})

const messages = (values: CustomerPaymentFormValues) => {
  const result = customerPaymentFormSchema.safeParse(values)
  return result.success ? [] : result.error.issues.map((issue) => issue.message)
}

describe('customerPaymentFormSchema — descuento', () => {
  it('acepta pagos + descuento que saldan la factura', () => {
    expect(messages(form({}))).toEqual([])
  })

  it('rechaza descuento con abono parcial', () => {
    const values = form({
      receivables: [{ accountReceivableId: 'ar1', balance: 100000, selected: true, amount: 60000 }],
      payments: [{ method: 'efectivo_oficina', amount: 50000 }],
    })
    expect(messages(values)).toContain(
      `El descuento solo aplica si se paga la factura completa. Abono requerido: ${formatCOP(100000)}`,
    )
  })

  it('exige motivo', () => {
    expect(messages(form({ discountReason: '' }))).toContain('Selecciona el motivo del descuento')
  })

  it('rechaza cubrir el 100% con Oferta', () => {
    expect(messages(form({ discountAmount: 100000, payments: [] }))).toContain(
      'Solo Castigo de Cartera o Mercancía Extraviada pueden cubrir el total de la deuda',
    )
  })

  it('acepta cubrir el 100% sin pagos con Castigo de Cartera', () => {
    expect(
      messages(form({ discountReason: 'castigo_cartera', discountAmount: 100000, payments: [] })),
    ).toEqual([])
  })

  it('rechaza descuento mayor que la deuda', () => {
    expect(
      messages(form({ discountReason: 'castigo_cartera', discountAmount: 120000, payments: [] })),
    ).toContain(`El descuento no puede superar la deuda (${formatCOP(100000)})`)
  })

  it('exige que los pagos sumen la deuda menos el descuento', () => {
    expect(messages(form({ payments: [{ method: 'efectivo_oficina', amount: 95000 }] }))).toContain(
      `Las formas de pago deben sumar ${formatCOP(90000)}`,
    )
  })

  it('sin descuento ignora los campos de descuento y permite abono parcial', () => {
    const values = form({
      hasDiscount: false,
      discountReason: '',
      discountAmount: 0,
      receivables: [{ accountReceivableId: 'ar1', balance: 100000, selected: true, amount: 60000 }],
      payments: [{ method: 'efectivo_oficina', amount: 60000 }],
    })
    expect(messages(values)).toEqual([])
  })
})

describe('customerPaymentFormSchema — saldos a favor', () => {
  const base = {
    hasDiscount: false,
    discountReason: '' as const,
    discountAmount: 0,
  }

  it('los saldos a favor cuentan como pago', () => {
    const values = form({
      ...base,
      payments: [{ method: 'efectivo_oficina', amount: 70000 }],
      credits: [{ customerCreditId: 'cc1', balance: 30000, amount: 30000 }],
    })
    expect(messages(values)).toEqual([])
  })

  it('un saldo a favor puede cubrir todo sin formas de pago', () => {
    const values = form({
      ...base,
      payments: [],
      credits: [{ customerCreditId: 'cc1', balance: 100000, amount: 100000 }],
    })
    expect(messages(values)).toEqual([])
  })

  it.each([30000, 60000])('rechaza un saldo a favor usado a medias (%i de 50000)', (amount) => {
    const values = form({
      ...base,
      payments: [{ method: 'efectivo_oficina', amount: 100000 - amount }],
      credits: [{ customerCreditId: 'cc1', balance: 50000, amount }],
    })
    expect(messages(values)).toContain(
      `El saldo a favor se usa completo o no se usa. Saldo disponible: ${formatCOP(50000)}`,
    )
  })

  it('exige que pagos + saldos a favor cuadren con la deuda', () => {
    const values = form({
      ...base,
      payments: [{ method: 'efectivo_oficina', amount: 80000 }],
      credits: [{ customerCreditId: 'cc1', balance: 30000, amount: 30000 }],
    })
    expect(messages(values)).toContain(`Las formas de pago deben sumar ${formatCOP(70000)}`)
  })

  it('marca error en la fila del saldo que ya no cabe (con descuento) y valida de nuevo al subir el abono', () => {
    const overflow = 'El saldo a favor es mayor que lo pendiente: aumenta el abono o desmárcalo'
    const credits = [{ customerCreditId: 'cc1', balance: 30000, amount: 30000 }]
    const small = form({
      hasDiscount: true,
      discountReason: 'oferta',
      discountAmount: 80000,
      payments: [],
      credits,
      receivables: [
        { accountReceivableId: 'ar1', balance: 100000, selected: true, amount: 100000 },
      ],
    })
    const result = customerPaymentFormSchema.safeParse(small)
    const issue = result.success
      ? undefined
      : result.error.issues.find((zodIssue) => zodIssue.message === overflow)
    expect(issue?.path).toEqual(['credits', 0, 'amount'])

    const ok = form({ ...base, payments: [{ method: 'efectivo_oficina', amount: 70000 }], credits })
    expect(messages(ok)).not.toContain(overflow)
  })

  it('rechaza saldos a favor que superan la deuda', () => {
    const values = form({
      ...base,
      payments: [],
      credits: [{ customerCreditId: 'cc1', balance: 200000, amount: 200000 }],
    })
    expect(messages(values)).toContain(
      `Los saldos a favor y el descuento superan la deuda (${formatCOP(100000)})`,
    )
  })
})
