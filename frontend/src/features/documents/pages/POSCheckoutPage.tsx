import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm, useFieldArray } from 'react-hook-form'
import { CalendarDays, CheckCircle2, User, UserCog } from 'lucide-react'
import {
  Combobox,
  ConfirmDialog,
  SegmentedToggle,
  CreditsPanel,
  CustomerBranchSelect,
} from '@/components/shared'
import { cn } from '@/lib/utils'
import { docNumber, todayInBogota } from '@/lib/format'
import { INVOICE_WARNING } from '../documents.constants'
import type { DocumentFormValues } from '../document-form/document-form.schema'
import {
  canOfferCredit,
  getCreditAmount,
  hasCreditLine as hasCreditLineIn,
  isCreditFullSale,
  isCreditOverLimit,
} from '../pos-checkout/checkout.rules'
import { MissingStockDialog } from '../components/MissingStockDialog'
import { CreditLimitPanel } from '../pos-checkout/components/CreditLimitPanel'
import { CreditLimitErrorPanel } from '../pos-checkout/components/CreditLimitErrorPanel'
import { PaymentLinesField } from '../pos-checkout/components/PaymentLinesField'
import { PendingConversionNotice } from '../pos-checkout/components/PendingConversionNotice'
import { SaleCart } from '../pos-checkout/components/SaleCart'
import { SaleHeader } from '../pos-checkout/components/SaleHeader'
import { SaleSummary } from '../pos-checkout/components/SaleSummary'
import { findMissingItems } from '../pos-checkout/find-missing-items.rules'
import { CREDITS_OVER_TOTAL_MESSAGE } from '../pos-checkout/pos-checkout.constants'
import { useAppliedCredits } from '../pos-checkout/hooks/useAppliedCredits'
import { useCartProducts } from '../pos-checkout/hooks/useCartProducts'
import { useConfirmSale } from '../pos-checkout/hooks/useConfirmSale'
import { useCreditLimit } from '../pos-checkout/hooks/useCreditLimit'
import { useInvoiceWarning } from '../pos-checkout/hooks/useInvoiceWarning'
import { usePaymentLines } from '../pos-checkout/hooks/usePaymentLines'
import { useSaleDraft } from '../pos-checkout/hooks/useSaleDraft'
import { useSaleMode } from '../pos-checkout/hooks/useSaleMode'
import { useSaleParties } from '../pos-checkout/hooks/useSaleParties'
import { useSaleTotals } from '../pos-checkout/hooks/useSaleTotals'

export default function POSCheckoutPage() {
  const navigate = useNavigate()

  // Reusa el form genérico solo para el input de escaneo; el resto de sus campos no se usan, la venta se arma aparte.
  const form = useForm<DocumentFormValues>({
    defaultValues: { type: 'PV', date: todayInBogota(), items: [] },
  })
  const { fields, append, remove, replace } = useFieldArray({
    control: form.control,
    name: 'items',
  })
  const cartItems = form.watch('items')

  const parties = useSaleParties()
  const { thirdPartyId, sellerId } = parties
  const {
    canCreateCOT,
    canCreatePOSO,
    mode,
    setMode,
    official,
    setOfficial,
    isCredit,
    docType,
    accent,
  } = useSaleMode()

  const { productDetailByCode, minSalePriceByProductId, priceFloorViolations } =
    useCartProducts(cartItems)
  const { total, hasValidItems, totalUnits, officialTotals, grandTotal } = useSaleTotals(
    cartItems,
    fields.length,
    official,
  )
  const credits = useAppliedCredits({ thirdPartyId, official, total, grandTotal })
  const { creditsApplied, totalToPay } = credits
  const payments = usePaymentLines(totalToPay)

  // Crédito parcial: solo POS normal con cliente; si deja de aplicar, se quitan sus líneas.
  const creditAllowed =
    !isCredit && canOfferCredit({ official, hasCustomer: Boolean(thirdPartyId) })
  const hasCreditLine = creditAllowed && totalToPay > 0 && hasCreditLineIn(payments.paymentLines)
  const { removeCreditLines } = payments
  const mustDropCreditLines = !creditAllowed && hasCreditLineIn(payments.paymentLines)
  useEffect(() => {
    if (mustDropCreditLines) removeCreditLines()
  }, [mustDropCreditLines]) // eslint-disable-line react-hooks/exhaustive-deps

  const {
    creditData,
    isLoadingCredit,
    isCreditQueryError,
    refetchCredit,
    creditError,
    clearCreditError,
    handleCreditError,
  } = useCreditLimit(mode, isCredit, thirdPartyId, hasCreditLine)

  const draft = useSaleDraft({
    mode,
    official,
    setMode,
    setOfficial,
    parties,
    replaceItems: replace,
    setPaymentRows: payments.setPaymentRows,
    handleCreditError,
  })
  const { draftId, sourceDocument, pendingPreventa } = draft

  // Si el saldo a favor cubre toda la venta no hay nada que cobrar: no se piden formas de pago.
  const needsPayments = !isCredit && totalToPay > 0
  // Bloqueo duro sobre el neto (total menos saldos a favor); no hay override, se sube el cupo desde la ficha del cliente.
  const creditExceeded =
    isCredit && Boolean(creditData) && total - creditsApplied > creditData!.availableCredit

  const creditAmount = hasCreditLine ? getCreditAmount(payments.paymentLines) : 0
  const creditCoversAll = hasCreditLine && isCreditFullSale(creditAmount, totalToPay)
  const creditLineOverLimit =
    hasCreditLine && isCreditOverLimit(creditAmount, creditData?.availableCredit)

  const missingItems = findMissingItems({
    thirdPartyId,
    isLoadingBranches: parties.isLoadingBranches,
    needsBranch: parties.needsBranch,
    customerBranchId: parties.customerBranchId,
    sellerId,
    needsPayments,
    paymentLines: payments.paymentLines,
    totalToPay,
    hasValidItems,
    hasPriceFloorViolations: priceFloorViolations.length > 0,
    isCredit: isCredit || hasCreditLine,
    isLoadingCredit,
    creditExceeded,
    creditCoversAll,
    creditLineOverLimit,
    creditsOverTotal: credits.creditsOverTotal,
    creditUnavailable: (isCredit || hasCreditLine) && isCreditQueryError && !creditData,
  })
  const canConfirm = missingItems.length === 0
  // Lecturas del lector todavía en fila: no se confirma la venta hasta procesarlas
  const [isScanPending, setIsScanPending] = useState(false)

  const { handleConfirm, isSubmitting, missingStock, setMissingStock } = useConfirmSale({
    canConfirm,
    docType,
    official,
    isCredit,
    draftId,
    setDraftId: draft.setDraftId,
    setDraftNumber: draft.setDraftNumber,
    thirdPartyId,
    customerBranchId: parties.customerBranchId,
    needsBranch: parties.needsBranch,
    sellerId,
    needsPayments,
    paymentLines: payments.paymentLines,
    cartItems,
    selectedCredits: credits.selectedCredits,
    clearCreditError,
    handleCreditError,
  })

  const { isWarningOpen, requestConfirm, acceptWarning, cancelWarning } = useInvoiceWarning({
    official,
    confirmSale: handleConfirm,
  })

  if (draft.resumeDraftId && !draftId) {
    return <div className="h-64 rounded-2xl bg-surface-raised animate-pulse" />
  }

  return (
    <div className="space-y-6 pb-10" data-pos-m2={official || undefined}>
      <SaleHeader
        docType={docType}
        isCredit={isCredit}
        draftId={draftId}
        draftNumber={draft.draftNumber}
        sourceDocument={sourceDocument}
        onBack={() => navigate('/documents')}
      />

      {draftId && (
        <p className="text-content-muted text-sm font-accent">
          El tipo de venta se elige antes de convertir o guardar. Para cambiarlo, elimina el
          borrador.
        </p>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 space-y-6">
          {/* Datos de la venta */}
          <div className={cn('card-hard p-4 sm:p-6 space-y-5 border-l-[6px]', accent.border)}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ui-divide pb-3">
              <h2 className="text-base text-content">Datos de la venta</h2>
              <div className="flex flex-wrap items-center gap-3">
                {canCreatePOSO && (
                  <SegmentedToggle
                    checked={official}
                    disabled={Boolean(draftId)}
                    onChange={(checked) => {
                      if (draftId || sourceDocument) return
                      setOfficial(checked)
                      if (checked) {
                        setMode('POS')
                        draft.setPendingPreventa(null)
                      } else if (thirdPartyId) {
                        // El cliente pudo elegirse en modo oficial, donde no se buscó su preventa activa.
                        void draft.checkPendingPreventa(thirdPartyId)
                      }
                    }}
                    uncheckedLabel="M1"
                    checkedLabel="M2"
                  />
                )}
                {canCreateCOT && !official && (
                  <SegmentedToggle
                    checked={isCredit}
                    disabled={Boolean(draftId)}
                    onChange={(checked) => {
                      if (!draftId) setMode(checked ? 'COT' : 'POS')
                    }}
                    uncheckedLabel="Contado"
                    checkedLabel="Crédito"
                  />
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="space-y-1.5">
                <label className="flex items-center gap-1.5 text-sm font-medium text-content-secondary">
                  <User className="w-3.5 h-3.5" />
                  Cliente <span className="text-red-500">*</span>
                </label>
                <Combobox
                  value={thirdPartyId}
                  onChange={(id, option) => {
                    void draft.handleCustomerSelected(id, option.label)
                  }}
                  options={parties.thirdPartyDisplayOptions}
                  isLoading={parties.isLoadingThirdParties}
                  placeholder="Selecciona un cliente..."
                  searchValue={parties.thirdPartySearch}
                  onSearchChange={parties.setThirdPartySearch}
                />
                {draft.checkingPreventa && (
                  <p className="text-xs text-content-faint font-accent">
                    Buscando preventas activas...
                  </p>
                )}
                {thirdPartyId && (
                  <CustomerBranchSelect
                    branches={parties.customerBranches}
                    value={parties.customerBranchId}
                    onChange={parties.setCustomerBranchId}
                    isLoading={parties.isLoadingBranches}
                  />
                )}
              </div>

              <div className="space-y-1.5">
                <label className="flex items-center gap-1.5 text-sm font-medium text-content-secondary">
                  <UserCog className="w-3.5 h-3.5" />
                  Vendedora <span className="text-red-500">*</span>
                </label>
                <Combobox
                  value={sellerId}
                  onChange={(id, option) => parties.selectSeller(id, option.label)}
                  options={parties.sellerDisplayOptions}
                  isLoading={parties.isLoadingSeller}
                  placeholder="Selecciona una vendedora..."
                  searchValue={parties.sellerSearch}
                  onSearchChange={parties.setSellerSearch}
                />
              </div>

              <div className="space-y-1.5">
                <label className="flex items-center gap-1.5 text-sm font-medium text-content-secondary">
                  <CalendarDays className="w-3.5 h-3.5" />
                  Fecha
                </label>
                <input
                  type="date"
                  value={todayInBogota()}
                  readOnly
                  className="input-hard w-full px-3 py-2 text-sm text-content border-ui-border-medium opacity-60 cursor-not-allowed"
                />
              </div>

              {/* Formas de pago — solo venta de contado con algo por cobrar. */}
              {needsPayments && (
                <PaymentLinesField
                  paymentLines={payments.paymentLines}
                  paymentDifference={payments.paymentDifference}
                  totalToPay={totalToPay}
                  official={official}
                  hasCustomer={Boolean(thirdPartyId)}
                  availableCredit={creditData?.availableCredit}
                  isLoadingCredit={isLoadingCredit}
                  isCreditQueryError={isCreditQueryError}
                  onRetryCredit={() => void refetchCredit()}
                  onMethodChange={(index, method) => payments.updatePaymentRow(index, { method })}
                  onAmountChange={payments.changePaymentAmount}
                  onAdd={payments.addPaymentRow}
                  onRemove={payments.removePaymentRow}
                />
              )}
            </div>

            {isCredit && thirdPartyId && (
              <CreditLimitPanel
                creditData={creditData}
                isLoading={isLoadingCredit}
                creditExceeded={creditExceeded}
                netAmount={total - creditsApplied}
                onRetry={() => void refetchCredit()}
              />
            )}

            {creditError && (
              <CreditLimitErrorPanel message={creditError.message} detail={creditError.detail} />
            )}

            {/* Saldo a favor del cliente aplicable a esta venta. */}
            {!official && (
              <CreditsPanel
                title="Saldo a favor del cliente"
                credits={credits.availableCredits.map((credit) => ({
                  id: credit.id,
                  balance: credit.balance,
                  label: credit.sourceDocument
                    ? docNumber(credit.sourceDocument.type, credit.sourceDocument.number)
                    : 'Saldo a favor',
                }))}
                creditAmounts={credits.creditAmounts}
                setCreditUsed={credits.setCreditUsed}
                canUseCredit={credits.canUseCredit}
                creditsApplied={creditsApplied}
                totalAvailable={credits.totalAvailable}
                error={credits.creditsOverTotal ? CREDITS_OVER_TOTAL_MESSAGE : undefined}
              />
            )}
          </div>

          {pendingPreventa && !official && (
            <PendingConversionNotice
              document={pendingPreventa}
              isCredit={isCredit}
              cartItemCount={fields.length}
              isConverting={draft.isConverting}
              onConvert={() => draft.doConvert(pendingPreventa.id)}
              onDismiss={() => draft.setPendingPreventa(null)}
            />
          )}

          <SaleCart
            docType={docType}
            official={official}
            form={form}
            fields={fields}
            append={append}
            remove={remove}
            cartItems={cartItems}
            productDetailByCode={productDetailByCode}
            minSalePriceByProductId={minSalePriceByProductId}
            onScanPendingChange={setIsScanPending}
          />
        </div>

        <SaleSummary
          official={official}
          isCredit={isCredit}
          total={total}
          creditsApplied={creditsApplied}
          totalToPay={totalToPay}
          officialTotals={officialTotals}
          itemCount={fields.length}
          totalUnits={totalUnits}
          missingItems={missingItems}
          canConfirm={canConfirm && !isScanPending}
          isSubmitting={isSubmitting}
          onConfirm={requestConfirm}
          onCancel={() => navigate('/documents')}
        />
      </div>

      <ConfirmDialog
        open={isWarningOpen}
        title="Confirmar venta"
        description={INVOICE_WARNING}
        confirmLabel="Confirmar venta"
        isPending={isSubmitting || isScanPending}
        onConfirm={() => void acceptWarning()}
        onCancel={() => {
          if (!isSubmitting) cancelWarning()
        }}
        icon={
          <div className="w-10 h-10 rounded-xl flex items-center justify-center selected-ink shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        }
      />

      {missingStock && (
        <MissingStockDialog missingStock={missingStock} onClose={() => setMissingStock(null)} />
      )}
    </div>
  )
}
