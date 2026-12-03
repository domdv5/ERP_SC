import { FileText } from 'lucide-react'
import { BackLink } from '@/components/shared'

interface DocumentDetailErrorProps {
  onRetry: () => void
}

export function DocumentDetailError({ onRetry }: DocumentDetailErrorProps) {
  return (
    <div className="space-y-4">
      <BackLink to="/documents" />
      <div className="bg-surface rounded-2xl border border-ui-border p-8 text-center">
        <FileText className="w-12 h-12 text-content-faint mx-auto mb-3" />
        <p className="text-content-secondary mb-3">Error al cargar la operación</p>
        <button onClick={onRetry} className="text-sm link-plain">
          Intentar de nuevo
        </button>
      </div>
    </div>
  )
}
