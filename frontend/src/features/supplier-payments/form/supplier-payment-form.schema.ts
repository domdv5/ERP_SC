import { z } from 'zod'
import { formatCOP } from '@/lib/format'
import { findCreditOverflowIndex } from '@/lib/credit-application'
import { CREDITS_OVERFLOW_MESSAGE, SUPPLIER_PAYMENT_METHODS } from '../supplier-payments.constants'

// El input con separador de miles (ThousandsInput) devuelve vacío como `undefined`; se trata
// como 0 para que la validación siempre sume números.
const moneyAmount = z.preprocess(
  (value) => (value == null ? 0 : value),
  z.number().min(0, 'El monto no puede ser negativo'),
)

// `balance` viaja en cada fila solo para validar en el cliente que no se abone/aplique más de
// lo disponible; se descarta antes de armar el payload real.
const payableRowSchema = z.object({
  accountPayableId: z.string(),
  balance: z.coerce.number(),
  selected: z.boolean(),
  amount: moneyAmount,
})

const creditRowSchema = z.object({
  supplierCreditId: z.string(),
  balance: z.coerce.number(),
  amount: moneyAmount,
})

const paymentLineSchema = z.object({
  method: z.enum(SUPPLIER_PAYMENT_METHODS, { error: 'Selecciona una forma de pago' }),
  amount: moneyAmount,
  reference: z.string().optional(),
  bank: z.string().optional(),
})

const baseSchema = z.object({
  supplierId: z.string().min(1, 'Selecciona un proveedor'),
  date: z.string().min(1, 'La fecha es requerida'),
  notes: z.string().optional(),
  payables: z.array(payableRowSchema),
  credits: z.array(creditRowSchema),
  payments: z.array(paymentLineSchema),
})

export type SupplierPaymentFormValues = z.infer<typeof baseSchema>

// Todo el cuadre (abonos, saldo a favor, formas de pago) se valida junto, igual que hace el
// backend en una sola transacción: si algo no cuadra acá, tampoco va a cuadrar allá.
export const supplierPaymentFormSchema = baseSchema.superRefine((data, ctx) => {
  const selectedPayables = data.payables.filter((payable) => payable.selected)

  if (selectedPayables.length === 0) {
    ctx.addIssue({
      code: 'custom',
      message: 'Selecciona al menos una cuenta por pagar',
      path: ['payables'],
    })
  }

  data.payables.forEach((payable, index) => {
    if (!payable.selected) return
    if (payable.amount <= 0) {
      ctx.addIssue({
        code: 'custom',
        message: 'El abono debe ser mayor que 0',
        path: ['payables', index, 'amount'],
      })
    } else if (payable.amount > payable.balance) {
      ctx.addIssue({
        code: 'custom',
        message: `No puede superar el saldo (${formatCOP(payable.balance)})`,
        path: ['payables', index, 'amount'],
      })
    }
  })

  data.credits.forEach((credit, index) => {
    if (credit.amount > 0 && Math.round(credit.amount * 100) !== Math.round(credit.balance * 100)) {
      ctx.addIssue({
        code: 'custom',
        message: `El saldo a favor se usa completo o no se usa. Saldo disponible: ${formatCOP(credit.balance)}`,
        path: ['credits', index, 'amount'],
      })
    }
  })

  const totalAbonos = selectedPayables.reduce(
    (sum, selectedPayable) => sum + selectedPayable.amount,
    0,
  )
  const overflowIndex = findCreditOverflowIndex(
    data.credits.map((credit) => credit.amount),
    totalAbonos,
  )
  if (overflowIndex >= 0) {
    ctx.addIssue({
      code: 'custom',
      message: CREDITS_OVERFLOW_MESSAGE,
      path: ['credits', overflowIndex, 'amount'],
    })
  }
  const totalCredits = data.credits.reduce((sum, credit) => sum + credit.amount, 0)
  const totalPayments = data.payments.reduce((sum, payment) => sum + payment.amount, 0)
  const dineroAPagar = Math.max(totalAbonos - totalCredits, 0)

  if (totalCredits > totalAbonos) {
    ctx.addIssue({
      code: 'custom',
      message: 'El saldo a favor aplicado no puede superar el total de abonos',
      path: ['credits'],
    })
  }

  // Montos en pesos enteros: se compara redondeado para no fallar por residuos de coma
  // flotante (misma tolerancia que usa el backend con `toCents`).
  if (Math.round(totalPayments) !== Math.round(dineroAPagar)) {
    ctx.addIssue({
      code: 'custom',
      message: `Las formas de pago deben sumar ${formatCOP(dineroAPagar)}`,
      path: ['payments'],
    })
  }
})
