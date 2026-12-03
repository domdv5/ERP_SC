import type { UseFormRegister } from 'react-hook-form'
import { CREDIT_USABLE_IN_OPTIONS, DVV_REFUND_METHOD_OPTIONS } from '../../documents.constants'
import type { DocumentFormValues } from '../document-form.schema'

interface DocumentExtraFieldsProps {
  register: UseFormRegister<DocumentFormValues>
  docType: DocumentFormValues['type']
  needsAdjustmentReason: boolean
  currentAdjustmentReason: DocumentFormValues['adjustmentReason']
  currentRefundMethod: DocumentFormValues['refundMethod']
  currentCreditUsableIn: DocumentFormValues['creditUsableIn']
}

export function DocumentExtraFields({
  register,
  docType,
  needsAdjustmentReason,
  currentAdjustmentReason,
  currentRefundMethod,
  currentCreditUsableIn,
}: DocumentExtraFieldsProps) {
  return (
    <>
      {/* Modalidad de devolución — solo devoluciones en venta. Define si la devolución deja
          saldo a favor, es un cambio de producto, o se devuelve el dinero. */}
      {docType === 'DVV' && (
        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-content-secondary">
            Modalidad de devolución <span className="text-red-500">*</span>
          </label>
          <select
            {...register('refundMethod')}
            className="input-hard w-full sm:w-72 px-3 py-2 text-sm text-content transition-all border-ui-border-medium"
          >
            <option value="">Selecciona una modalidad</option>
            {DVV_REFUND_METHOD_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Destino del saldo — solo DVV con saldo a favor; sin opción marcada para que el operador elija. */}
      {docType === 'DVV' && currentRefundMethod === 'saldo_a_favor' && (
        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-content-secondary">
            ¿Dónde se usa este saldo? <span className="text-red-500">*</span>
          </label>
          <select
            {...register('creditUsableIn')}
            className="input-hard w-full sm:w-72 px-3 py-2 text-sm text-content transition-all border-ui-border-medium"
          >
            <option value="">Selecciona dónde se usa</option>
            {CREDIT_USABLE_IN_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {currentCreditUsableIn && (
            <p className="text-xs text-content-muted font-accent">
              {
                CREDIT_USABLE_IN_OPTIONS.find((option) => option.value === currentCreditUsableIn)
                  ?.helper
              }
            </p>
          )}
        </div>
      )}

      {/* Detalle del motivo — solo en entradas por ajuste cuando el motivo es "Otro" */}
      {needsAdjustmentReason && currentAdjustmentReason === 'otro' && (
        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-content-secondary">
            Explica el motivo <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            maxLength={300}
            placeholder="Describe el motivo real del ajuste..."
            {...register('adjustmentReasonOther')}
            className="input-hard w-full px-3 py-2 text-sm border-ui-border-medium text-content placeholder:text-content-faint transition-all"
          />
        </div>
      )}

      {/* Notas */}
      <div className="space-y-1.5">
        <label className="block text-sm font-medium text-content-secondary">Notas</label>
        <textarea
          rows={2}
          {...register('notes')}
          placeholder="Observaciones opcionales..."
          className="input-hard w-full px-3 py-2 text-sm border-ui-border-medium text-content placeholder:text-content-faint transition-all resize-none"
        />
      </div>
    </>
  )
}
