import type { ReactNode } from 'react'

export function ChartTooltip({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl border border-ui-border-medium bg-surface px-3 py-2 shadow-md text-xs text-content-secondary space-y-0.5 max-w-64">
      {children}
    </div>
  )
}
