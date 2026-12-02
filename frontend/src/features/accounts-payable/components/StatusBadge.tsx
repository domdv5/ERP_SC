import { cn } from '@/lib/utils'
import type { AccountsPayableStatus } from '../types'
import { STATUS_LABELS } from '../accounts-payable.constants'

interface StatusBadgeProps {
  status: AccountsPayableStatus
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const info = STATUS_LABELS[status] ?? {
    label: status,
    className: 'bg-content-faint/10 text-content-faint',
  }
  return <span className={cn('pill-stamp whitespace-nowrap', info.className)}>{info.label}</span>
}
