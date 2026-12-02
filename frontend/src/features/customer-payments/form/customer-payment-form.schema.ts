import { z } from 'zod'
import { formatCOP } from '@/lib/format'
import { findCreditOverflowIndex } from '@/lib/credit-application'
import {
  CREDITS_OVERFLOW_MESSAGE,
  CUSTOMER_PAYMENT_DISCOUNT_REASONS,
  CUSTOMER_PAYMENT_METHODS,
  FULL_COVER_DISCOUNT_REASONS,
} from '../customer-payments.constants'

// El input con separador de miles (ThousandsInput) devuelve vacío como `undefined`; se trata
// como 0 para que la validación siempre sume números.
const moneyAmount = z.preprocess(
  (value) => (value == null ? 0 : value),
  z.number().min(0, 'El monto no puede ser negativo'),
)

// `balance` viaja en cada fila solo para validar en el cliente que no se abone más de lo
// disponible; se descarta antes de armar el payload real.
const receivableRowSchema = z.object({
  accountReceivableId: z.string(),
  balance: z.coerce.number(),
  selected: z.boolean(),
  amount: moneyAmount,
})

const paymentLineSchema = z.object({
  method: z.enum(CUSTOMER_PAYMENT_METHODS, { error: 'Selecciona una forma de pago' }),
  amount: moneyAmount,
  reference: z.string().optional(),
  bank: z.string().optional(),
})

// Saldo a favor disponible de la sucursal; amount 0 = no se usa en este recibo.
const creditRowSchema = z.object({
  customerCreditId: z.string(),
  balance: z.coerce.number(),
  amount: moneyAmount,
})

const baseSchema = z.object({
  clientId: z.string().min(1, 'Selecciona un cliente'),
  // '' = sin elegir, 'none' = facturas sin sucursal
  customerBranchId: z.string(),
  date: z.string().min(1, 'La fecha es requerida'),
  notes: z.string().optional(),
  receivables: z.array(receivableRowSchema),
  payments: z.array(paymentLineSchema),
  hasDiscount: z.boolean(),
  // '' = sin elegir
  discountReason: z.union([z.enum(CUSTOMER_PAYMENT_DISCOUNT_REASONS), z.literal('')]),
  discountAmount: moneyAmount,
  credits: z.array(creditRowSchema),
})

export type CustomerPaymentFormValues = z.infer<typeof baseSchema>

// Cuadre exacto (sin saldo a favor): se valida junto, igual que hace el backend en una sola
// transacción — si algo no cuadra acá, tampoco va a cuadrar allá.
export const customerPaymentFormSchema = baseSchema.superRefine((data, ctx) => {
  const selectedReceivables = data.receivables.filter((receivable) => receivable.selected)

  if (selectedReceivables.length === 0) {
    ctx.addIssue({
      code: 'custom',
      message: 'Selecciona al menos una cuenta por cobrar',
      path: ['receivables'],
    })
  }

  data.receivables.forEach((receivable, index) => {
    if (!receivable.selected) return
    if (receivable.amount <= 0) {
      ctx.addIssue({
        code: 'custom',
        message: 'El abono debe ser mayor que 0',
        path: ['receivables', index, 'amount'],
      })
    } else if (receivable.amount > receivable.balance) {
      ctx.addIssue({
        code: 'custom',
        message: `No puede superar el saldo (${formatCOP(receivable.balance)})`,
        path: ['receivables', index, 'amount'],
      })
    } else if (
      data.hasDiscount &&
      Math.round(receivable.amount) !== Math.round(receivable.balance)
    ) {
      // El descuento solo se da sobre el total: no existe descuento en abonos parciales.
      ctx.addIssue({
        code: 'custom',
        message: `El descuento solo aplica si se paga la factura completa. Abono requerido: ${formatCOP(receivable.balance)}`,
        path: ['receivables', index, 'amount'],
      })
    }
  })

  const totalAbonos = selectedReceivables.reduce(
    (sum, selectedReceivable) => sum + selectedReceivable.amount,
    0,
  )
  const totalPayments = data.payments.reduce((sum, payment) => sum + payment.amount, 0)
  const discount = data.hasDiscount ? data.discountAmount : 0

  data.credits.forEach((credit, index) => {
    if (credit.amount > 0 && Math.round(credit.amount * 100) !== Math.round(credit.balance * 100)) {
      ctx.addIssue({
        code: 'custom',
        message: `El saldo a favor se usa completo o no se usa. Saldo disponible: ${formatCOP(credit.balance)}`,
        path: ['credits', index, 'amount'],
      })
    }
  })
  const totalCredits = data.credits.reduce((sum, credit) => sum + credit.amount, 0)
  const overflowIndex = findCreditOverflowIndex(
    data.credits.map((credit) => credit.amount),
    totalAbonos - discount,
  )
  if (overflowIndex >= 0) {
    ctx.addIssue({
      code: 'custom',
      message: CREDITS_OVERFLOW_MESSAGE,
      path: ['credits', overflowIndex, 'amount'],
    })
  }

  if (data.hasDiscount) {
    if (data.discountReason === '') {
      ctx.addIssue({
        code: 'custom',
        message: 'Selecciona el motivo del descuento',
        path: ['discountReason'],
      })
    }
    if (discount <= 0) {
      ctx.addIssue({
        code: 'custom',
        message: 'El descuento debe ser mayor que 0',
        path: ['discountAmount'],
      })
    } else if (Math.round(discount) > Math.round(totalAbonos)) {
      ctx.addIssue({
        code: 'custom',
        message: `El descuento no puede superar la deuda (${formatCOP(totalAbonos)})`,
        path: ['discountAmount'],
      })
    } else if (
      Math.round(discount) === Math.round(totalAbonos) &&
      data.discountReason !== '' &&
      !FULL_COVER_DISCOUNT_REASONS.includes(data.discountReason)
    ) {
      ctx.addIssue({
        code: 'custom',
        message:
          'Solo Castigo de Cartera o Mercancía Extraviada pueden cubrir el total de la deuda',
        path: ['discountAmount'],
      })
    }
  }

  // Montos en pesos enteros: se compara redondeado para no fallar por residuos de coma
  // flotante (misma tolerancia que usa el backend con `toCents`).
  const expectedPayments = totalAbonos - discount - totalCredits
  if (Math.round(expectedPayments) < 0) {
    ctx.addIssue({
      code: 'custom',
      message: `Los saldos a favor y el descuento superan la deuda (${formatCOP(totalAbonos)})`,
      path: ['credits'],
    })
  }
  if (Math.round(totalPayments) !== Math.round(expectedPayments)) {
    ctx.addIssue({
      code: 'custom',
      message: `Las formas de pago deben sumar ${formatCOP(expectedPayments)}`,
      path: ['payments'],
    })
  }
})
