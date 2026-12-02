import type { DocumentType, PaymentMethod } from '../types'

// Mismo criterio que el backend, replicado para bloquear en el frontend antes de confirmar
export interface PriceFloorViolation {
  code: string
  unitPrice: number
  minSalePrice: number
}

// El cálculo genérico vive en @/lib/credit-application (compartido con Egresos); acá solo el nombre de campo
export interface SelectedCredit {
  customerCreditId: string
  amount: number
}

export interface PaymentLine {
  method: PaymentMethod | ''
  amount: number | undefined
}

// Modo del checkout: venta de contado (POS) o venta a crédito (COT). COT no lleva forma de
// pago, valida el cupo de crédito del cliente y genera una cuenta por cobrar al confirmar.
export type SaleMode = Extract<DocumentType, 'POS' | 'COT'>
