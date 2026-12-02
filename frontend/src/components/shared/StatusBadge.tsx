import { cn } from '@/lib/utils'

interface StatusBadgeProps<TStatus extends string> {
  status: TStatus
  labels: Record<TStatus, { label: string; className: string }>
}

export function StatusBadge<TStatus extends string>({ status, labels }: StatusBadgeProps<TStatus>) {
  const info = labels[status] ?? {
    label: status,
    className: 'bg-content-faint/10 text-content-faint',
  }
  return <span className={cn('pill-stamp whitespace-nowrap', info.className)}>{info.label}</span>
}
