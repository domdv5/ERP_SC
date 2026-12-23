import { Loader2, RotateCcw } from 'lucide-react'
import { usePermission } from '@/hooks/usePermission'
import { INVOICE_STATE_BADGE } from '@/lib/document-badges'
import { cn } from '@/lib/utils'
import type { ElectronicInvoice } from '../../types'
import { useRetryInvoice } from '../hooks/useRetryInvoice'

interface ElectronicInvoicePanelProps {
  documentId: string
  invoice: ElectronicInvoice
  onRetried: () => void
}

function getInvoiceHint({ state, message, canRetry }: ElectronicInvoice): string | null {
  if (state === 'in_process') {
    return message
      ? 'Se intentará de nuevo automáticamente.'
      : 'Esperando la respuesta de la DIAN; se actualiza sola.'
  }
  if (state === 'needs_review' && !canRetry) {
    return 'Busca la venta por su número en el portal de Britek.'
  }
  return null
}

export function ElectronicInvoicePanel({
  documentId,
  invoice,
  onRetried,
}: ElectronicInvoicePanelProps) {
  const canCreateInvoice = usePermission('document.create.POSO')
  const { retryInvoice, isRetrying } = useRetryInvoice({ documentId, onRetried })
  const badge = INVOICE_STATE_BADGE[invoice.state]
  const hint = getInvoiceHint(invoice)

  return (
    <div className="mt-4 px-4 py-3 rounded-xl bg-surface-raised border border-ui-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <p className="text-sm text-content-muted font-accent">Factura electrónica (DIAN)</p>
          <span className={cn('pill-stamp', badge.className)}>{badge.label}</span>
        </div>
        {invoice.message && (
          <p className="text-sm text-content-secondary break-words">{invoice.message}</p>
        )}
        {hint && <p className="text-sm text-content-muted">{hint}</p>}
      </div>
      {invoice.canRetry && canCreateInvoice && (
        <button
          type="button"
          onClick={() => retryInvoice()}
          disabled={isRetrying}
          className="btn-secondary w-full sm:w-auto shrink-0 flex items-center justify-center gap-2 px-4 py-2 text-sm disabled:opacity-60"
        >
          {isRetrying ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <RotateCcw className="w-4 h-4" />
          )}
          Reintentar
        </button>
      )}
    </div>
  )
}
