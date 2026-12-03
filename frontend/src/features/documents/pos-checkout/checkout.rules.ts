import type { PaymentLine, PriceFloorViolation } from './types'

export function findPriceFloorViolations(
  lines: { productId: string; code: string; unitPrice: number }[],
  minSalePriceByProductId: Map<string, number>,
): PriceFloorViolation[] {
  return lines
    .filter((line) => line.unitPrice < (minSalePriceByProductId.get(line.productId) ?? 0))
    .map((line) => ({
      code: line.code,
      unitPrice: line.unitPrice,
      minSalePrice: minSalePriceByProductId.get(line.productId) ?? 0,
    }))
}

// Lo que falta por cubrir (negativo = sobra); en centavos enteros para no arrastrar error de punto flotante.
export function calculatePaymentDifference(lines: PaymentLine[], totalToPay: number): number {
  const toCents = (value: number) => Math.round(value * 100)
  const paidCents = lines.reduce((sum, line) => sum + toCents(line.amount ?? 0), 0)
  return (toCents(totalToPay) - paidCents) / 100
}

// Misma regla que el backend al confirmar: cada fila con forma de pago y monto > 0, sin repetir, y suma exacta.
export function arePaymentsValid(lines: PaymentLine[], totalToPay: number): boolean {
  if (lines.length === 0) return totalToPay === 0
  const methods = lines.map((line) => line.method)
  return (
    lines.every((line) => line.method !== '' && (line.amount ?? 0) > 0) &&
    new Set(methods).size === methods.length &&
    calculatePaymentDifference(lines, totalToPay) === 0
  )
}

// El crédito solo existe en POS normal (M1) y con cliente elegido.
export function canOfferCredit(input: { official: boolean; hasCustomer: boolean }): boolean {
  return !input.official && input.hasCustomer
}

export function getCreditAmount(lines: PaymentLine[]): number {
  return lines.reduce((sum, line) => sum + (line.method === 'credito' ? (line.amount ?? 0) : 0), 0)
}

export function getPaidAmount(lines: PaymentLine[]): number {
  return lines.reduce((sum, line) => sum + (line.method !== 'credito' ? (line.amount ?? 0) : 0), 0)
}

export function hasCreditLine(lines: PaymentLine[]): boolean {
  return lines.some((line) => line.method === 'credito')
}

export function isCreditOverLimit(
  creditAmount: number,
  availableCredit: number | undefined,
): boolean {
  return availableCredit !== undefined && creditAmount > availableCredit
}

// Crédito que cubre todo lo que se cobra: debe ser una venta a crédito (COT).
export function isCreditFullSale(creditAmount: number, totalToPay: number): boolean {
  return creditAmount > 0 && totalToPay > 0 && creditAmount >= totalToPay
}
