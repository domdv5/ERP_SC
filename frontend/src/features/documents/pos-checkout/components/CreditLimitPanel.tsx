import { CreditCard } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatCOP } from '@/lib/format'
import type { CreditLimitSummary } from '../../types'

interface CreditLimitPanelProps {
  creditData: CreditLimitSummary | undefined
  isLoading: boolean
  creditExceeded: boolean
  netAmount: number
  onRetry: () => void
}

// Panel de cupo de crédito — informativo, solo lectura. La validación real la hace
// el backend; esto solo muestra el bloqueo antes de confirmar.
export function CreditLimitPanel({
  creditData,
  isLoading,
  creditExceeded,
  netAmount,
  onRetry,
}: CreditLimitPanelProps) {
  return (
    <div className="rounded-xl border border-indigo-200 dark:border-indigo-500/20 bg-indigo-50/60 dark:bg-indigo-500/10 p-4">
      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-700 dark:text-indigo-400">
        <CreditCard className="w-3.5 h-3.5" />
        Cupo de crédito del cliente
      </p>
      {isLoading ? (
        <p className="text-sm text-content-muted mt-2 font-accent">Consultando cupo...</p>
      ) : creditData ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3">
          <div>
            <p className="text-[11px] text-content-faint font-accent uppercase tracking-wide">
              Límite
            </p>
            <p className="text-sm text-content mt-0.5 font-mono">
              {formatCOP(creditData.creditLimit)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-content-faint font-accent uppercase tracking-wide">
              Usado
            </p>
            <p className="text-sm text-content mt-0.5 font-mono">
              {formatCOP(creditData.usedCredit)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-content-faint font-accent uppercase tracking-wide">
              Disponible
            </p>
            <p
              className={cn(
                'text-sm mt-0.5 font-mono',
                creditData.availableCredit <= 0
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-emerald-600 dark:text-emerald-400',
              )}
            >
              {formatCOP(creditData.availableCredit)}
            </p>
          </div>
        </div>
      ) : (
        <p className="text-sm text-content-muted mt-2 font-accent">
          No se pudo consultar el cupo.{' '}
          <button type="button" onClick={onRetry} className="btn-secondary px-2 py-0.5 text-xs">
            Reintentar
          </button>
        </p>
      )}
      {creditExceeded && creditData && (
        <p className="text-xs text-red-600 dark:text-red-400 mt-3">
          El neto a crédito ({formatCOP(netAmount)}) supera el cupo disponible (
          {formatCOP(creditData.availableCredit)}). Para realizarla, aumenta el cupo del cliente
          desde su ficha (requiere autorización).
        </p>
      )}
    </div>
  )
}
