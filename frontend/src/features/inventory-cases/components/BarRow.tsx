import type { ReactNode } from 'react'

export function BarRow({
  label,
  value,
  max,
  right,
}: {
  label: string
  value: number
  max: number
  right: ReactNode
}) {
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_auto] items-center gap-3 text-sm">
      <span className="text-content truncate" title={label}>
        {label}
      </span>
      <span className="h-3 bg-surface-hover border border-ui-border-medium rounded-sm overflow-hidden">
        <span
          className="block h-full bg-brand-secondary"
          style={{ width: `${max === 0 ? 0 : (value / max) * 100}%` }}
        />
      </span>
      <span className="text-right text-content-secondary tabular-nums">{right}</span>
    </li>
  )
}
