import { formatCOP } from '@/lib/format'
import type { AccountTotals } from '../types'
import { formatNumber } from '../reports.utils'

interface BalancePanelProps {
  label: string
  paidLabel: string
  totals: AccountTotals
  color: string
}

export function BalancePanel({ label, paidLabel, totals, color }: BalancePanelProps) {
  const paidPercent = totals.total > 0 ? Math.min(100, (totals.paid / totals.total) * 100) : 0

  return (
    <div className="rounded-xl border border-ui-border bg-surface-raised p-4 min-w-0">
      <p className="text-content-muted text-xs">{label}</p>
      <p className="text-content text-2xl font-display mt-1 truncate tabular-nums">
        {formatCOP(totals.balance)}
      </p>
      <div
        role="progressbar"
        aria-label={`${paidLabel}: ${Math.round(paidPercent)}%`}
        aria-valuenow={Math.round(paidPercent)}
        aria-valuemin={0}
        aria-valuemax={100}
        className="mt-3 h-2 rounded-full bg-surface-hover overflow-hidden"
      >
        <div
          className="h-full rounded-full"
          style={{ width: `${paidPercent}%`, backgroundColor: color }}
        />
      </div>
      <div className="flex justify-between gap-2 mt-2 text-xs text-content-muted">
        <span>
          {paidLabel} {formatCOP(totals.paid)} ({Math.round(paidPercent)}%)
        </span>
        <span className="shrink-0">{formatNumber(totals.openCount)} abiertas</span>
      </div>
    </div>
  )
}
