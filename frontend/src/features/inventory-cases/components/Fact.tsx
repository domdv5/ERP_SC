import type { ReactNode } from 'react'

export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <p className="font-mono text-[11px] uppercase tracking-wider text-content-muted">{label}</p>
      <div className="text-sm text-content font-medium">{children}</div>
    </div>
  )
}
