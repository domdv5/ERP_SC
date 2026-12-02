import type { UseFieldArrayReplace } from 'react-hook-form'
import type { DocumentType, PaymentMethod } from '../types'
import type { DocumentFormValues } from '../document-form/document-form.schema'
import type { SaleParties } from './hooks/useSaleParties'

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

export interface FindMissingItemsInput {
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

export interface UseAppliedCreditsArgs {
  thirdPartyId: string
  official: boolean
  total: number
  grandTotal: number
}

export interface UseConfirmSaleArgs {
  canConfirm: boolean
  docType: DocumentType
  official: boolean
  isCredit: boolean
  draftId: string | null
  setDraftId: (id: string) => void
  setDraftNumber: (number: string) => void
  thirdPartyId: string
  customerBranchId: string
  needsBranch: boolean
  sellerId: string
  needsPayments: boolean
  paymentLines: PaymentLine[]
  cartItems: DocumentFormValues['items']
  selectedCredits: SelectedCredit[]
  clearCreditError: () => void
  handleCreditError: (error: unknown) => boolean
}

export interface UseSaleDraftArgs {
  mode: SaleMode
  official: boolean
  setMode: (mode: SaleMode) => void
  setOfficial: (official: boolean) => void
  parties: SaleParties
  replaceItems: UseFieldArrayReplace<DocumentFormValues, 'items'>
  setPaymentRows: (rows: PaymentLine[]) => void
  handleCreditError: (error: unknown) => boolean
}
