import type { ExcessItem, ExcessUsage } from '@contracts/excesses'
import { VOID_REASON_LABELS } from './excesses.constants'

export function getUsageLink(usage: ExcessUsage) {
  return usage.documentType === 'RC'
    ? `/customer-payments/${usage.id}`
    : `/supplier-payments/${usage.id}`
}

export function getVoidLabel(excess: ExcessItem) {
  if (!excess.voidReason) return '—'
  if (excess.voidReason === 'otro') return excess.voidReasonOther ?? VOID_REASON_LABELS.otro
  return VOID_REASON_LABELS[excess.voidReason]
}
