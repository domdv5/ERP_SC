import { cn } from '@/lib/utils'
import type { InventoryCaseStatus } from '../types'
import { STATUS_PILL } from '../inventory-cases.constants'

export function CaseStatusPill({ status }: { status: InventoryCaseStatus }) {
  const { label, className } = STATUS_PILL[status]
  return <span className={cn('pill-stamp', className)}>{label}</span>
}
