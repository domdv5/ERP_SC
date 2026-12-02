import { formatCOP } from '@/lib/format'
import type { CreditLimitExceededDetail } from '../../types'

interface CreditLimitErrorPanelProps {
  message: string
  detail: CreditLimitExceededDetail
}

// Error de cupo devuelto por el backend (dos ventas compitiendo por el cupo, o al convertir).
export function CreditLimitErrorPanel({ message, detail }: CreditLimitErrorPanelProps) {
  return (
    <div className="rounded-xl border-2 border-red-300 dark:border-red-500/40 bg-red-50 dark:bg-red-500/10 p-4">
      <p className="text-sm text-red-700 dark:text-red-400 font-medium">{message}</p>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3 text-xs">
        <div>
          <p className="text-red-600/70 dark:text-red-400/70 font-accent">Límite</p>
          <p className="text-red-700 dark:text-red-400 mt-0.5 font-mono">
            {formatCOP(detail.creditLimit)}
          </p>
        </div>
        <div>
          <p className="text-red-600/70 dark:text-red-400/70 font-accent">Usado</p>
          <p className="text-red-700 dark:text-red-400 mt-0.5 font-mono">
            {formatCOP(detail.usedCredit)}
          </p>
        </div>
        <div>
          <p className="text-red-600/70 dark:text-red-400/70 font-accent">Disponible</p>
          <p className="text-red-700 dark:text-red-400 mt-0.5 font-mono">
            {formatCOP(detail.availableCredit)}
          </p>
        </div>
        <div>
          <p className="text-red-600/70 dark:text-red-400/70 font-accent">Solicitado</p>
          <p className="text-red-700 dark:text-red-400 mt-0.5 font-mono">
            {formatCOP(detail.requested)}
          </p>
        </div>
      </div>
    </div>
  )
}
