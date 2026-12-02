import { CREDITS_OVER_TOTAL_MESSAGE } from './pos-checkout.constants'
import type { PaymentLine } from './types'

import { arePaymentsValid } from './checkout.rules'
import { CREDIT_FULL_SALE_MESSAGE } from './pos-checkout.constants'

interface FindMissingItemsInput {
  thirdPartyId: string
  isLoadingBranches: boolean
  needsBranch: boolean
  customerBranchId: string
  sellerId: string
  needsPayments: boolean
  paymentLines: PaymentLine[]
  totalToPay: number
  hasValidItems: boolean
  hasPriceFloorViolations: boolean
  isCredit: boolean
  isLoadingCredit: boolean
  creditExceeded: boolean
  creditLineOverLimit?: boolean
  creditCoversAll?: boolean
  creditUnavailable?: boolean
  creditsOverTotal?: boolean
}

// Lista de pendientes que bloquean "Confirmar venta"; vacía = se puede confirmar.
export function findMissingItems(input: FindMissingItemsInput): string[] {
  const missingItems: string[] = []
  if (!input.thirdPartyId) missingItems.push('Selecciona un cliente')
  if (input.thirdPartyId && input.isLoadingBranches)
    missingItems.push('Cargando sucursales del cliente...')
  if (input.needsBranch && !input.customerBranchId)
    missingItems.push('Selecciona la sucursal del cliente')
  if (!input.sellerId) missingItems.push('Selecciona una vendedora')
  if (input.needsPayments && input.paymentLines.some((line) => !line.method))
    missingItems.push('Selecciona una forma de pago')
  if (input.needsPayments && !arePaymentsValid(input.paymentLines, input.totalToPay))
    missingItems.push('Las formas de pago deben sumar el total a cobrar')
  if (!input.hasValidItems) missingItems.push('Agrega al menos un producto con cantidad válida')
  if (input.hasPriceFloorViolations)
    missingItems.push('Corrige los precios por debajo del mínimo permitido')
  if (input.isCredit && input.thirdPartyId && input.isLoadingCredit)
    missingItems.push('Cargando cupo de crédito del cliente...')
  if (input.creditExceeded)
    missingItems.push('La venta supera el cupo de crédito disponible del cliente')
  if (input.creditCoversAll) missingItems.push(CREDIT_FULL_SALE_MESSAGE)
  if (input.creditLineOverLimit)
    missingItems.push('El crédito de la venta supera el cupo disponible del cliente')
  if (input.creditsOverTotal) missingItems.push(CREDITS_OVER_TOTAL_MESSAGE)
  if (input.creditUnavailable)
    missingItems.push('No se pudo consultar el cupo de crédito del cliente')
  return missingItems
}
