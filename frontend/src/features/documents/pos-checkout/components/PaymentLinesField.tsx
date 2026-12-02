import { Plus, Trash2, Wallet } from 'lucide-react'
import type { PaymentLine } from '../types'

import { ThousandsInput } from '@/components/shared'

import { cn } from '@/lib/utils'

import { formatCOP } from '@/lib/format'

import { PAYMENT_METHOD_OPTIONS } from '../../documents.constants'

import { CREDIT_FULL_SALE_MESSAGE } from '../pos-checkout.constants'

import { canOfferCredit, isCreditFullSale, isCreditOverLimit } from '../checkout.rules'
import type { PaymentMethod } from '../../types'

interface PaymentLinesFieldProps {
  paymentLines: PaymentLine[]
  paymentDifference: number
  totalToPay: number
  official: boolean
  hasCustomer: boolean
  availableCredit: number | undefined
  isLoadingCredit: boolean
  isCreditQueryError?: boolean
  onRetryCredit?: () => void
  onMethodChange: (index: number, method: PaymentMethod | '') => void
  onAmountChange: (index: number, amount: number | undefined) => void
  onAdd: () => void
  onRemove: (index: number) => void
}

export function PaymentLinesField({
  paymentLines,
  paymentDifference,
  totalToPay,
  official,
  hasCustomer,
  availableCredit,
  isLoadingCredit,
  isCreditQueryError = false,
  onRetryCredit,
  onMethodChange,
  onAmountChange,
  onAdd,
  onRemove,
}: PaymentLinesFieldProps) {
  const creditOffered = canOfferCredit({ official, hasCustomer })
  const offeredOptions = PAYMENT_METHOD_OPTIONS.filter(
    (option) => option.value !== 'credito' || creditOffered,
  )

  return (
    <div className="space-y-1.5 sm:col-span-2">
      <label className="flex items-center gap-1.5 text-sm font-medium text-content-secondary">
        <Wallet className="w-3.5 h-3.5" />
        Formas de pago <span className="text-red-500">*</span>
      </label>
      {paymentLines.map((line, index) => {
        const isCreditLine = line.method === 'credito'
        const amount = line.amount ?? 0
        const isFullSale = isCreditLine && isCreditFullSale(amount, totalToPay)
        const isOverLimit = isCreditLine && isCreditOverLimit(amount, availableCredit)
        const showCreditError =
          isCreditLine && !isFullSale && isCreditQueryError && availableCredit === undefined
        return (
          <div key={index} className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={line.method}
                onChange={(event) =>
                  onMethodChange(index, event.target.value as PaymentMethod | '')
                }
                className="input-hard flex-1 min-w-[12rem] px-3 py-2 text-sm text-content transition-all border-ui-border-medium"
              >
                <option value="">Selecciona una forma de pago</option>
                {offeredOptions
                  .filter(
                    (option) =>
                      option.value === line.method ||
                      !paymentLines.some((other) => other.method === option.value),
                  )
                  .map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
              </select>
              <ThousandsInput
                value={line.amount}
                onChange={(value) => onAmountChange(index, value)}
                className={cn(
                  'min-w-[8rem] flex-1 sm:flex-none sm:w-36 py-2 text-right bg-surface-raised',
                  (isFullSale || isOverLimit) && 'border-red-500',
                )}
              />
              {paymentLines.length > 1 && (
                <button
                  type="button"
                  onClick={() => onRemove(index)}
                  aria-label="Quitar forma de pago"
                  className="p-2 text-content-faint hover:text-red-500 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
            {isCreditLine && (
              <p
                className={cn(
                  'text-xs font-accent',
                  isFullSale || isOverLimit || showCreditError
                    ? 'text-red-600 dark:text-red-400 font-medium'
                    : 'text-content',
                )}
              >
                {isFullSale ? (
                  CREDIT_FULL_SALE_MESSAGE
                ) : showCreditError ? (
                  <>
                    No se pudo consultar el cupo.{' '}
                    <button
                      type="button"
                      onClick={onRetryCredit}
                      className="btn-secondary px-2 py-0.5 text-xs"
                    >
                      Reintentar
                    </button>
                  </>
                ) : isLoadingCredit || availableCredit === undefined ? (
                  'Consultando cupo...'
                ) : isOverLimit ? (
                  `El crédito supera el cupo disponible: ${formatCOP(availableCredit)}`
                ) : (
                  <>
                    Cupo disponible:{' '}
                    <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                      {formatCOP(availableCredit)}
                    </span>
                  </>
                )}
              </p>
            )}
          </div>
        )
      })}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onAdd}
          disabled={paymentLines.length >= offeredOptions.length}
          className="btn-secondary flex items-center gap-1.5 px-3 py-1.5 text-xs disabled:opacity-60 disabled:cursor-not-allowed"
        >
          <Plus className="w-3.5 h-3.5" />
          Agregar forma de pago
        </button>
        {paymentDifference !== 0 && (
          <span
            className={cn(
              'text-sm font-medium',
              paymentDifference > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-red-500',
            )}
          >
            {paymentDifference > 0
              ? `Falta ${formatCOP(paymentDifference)}`
              : `Sobra ${formatCOP(-paymentDifference)}`}
          </span>
        )}
      </div>
    </div>
  )
}
