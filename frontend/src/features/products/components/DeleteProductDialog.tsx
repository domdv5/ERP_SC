import { AlertTriangle } from 'lucide-react'
import type { ProductListItem } from '../types'

interface DeleteProductDialogProps {
  product: ProductListItem | null
  onConfirm: () => void
  onCancel: () => void
  isPending: boolean
}

export function DeleteProductDialog({
  product,
  onConfirm,
  onCancel,
  isPending,
}: DeleteProductDialogProps) {
  if (!product) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onCancel} />

      <div className="relative bg-surface rounded-2xl border-2 border-ui-border-medium shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto p-6">
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 rounded-full bg-red-100 dark:bg-red-500/20 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400" />
          </div>
          <div>
            <h3 className="font-semibold text-content">Eliminar producto</h3>
            <p className="text-sm text-content-muted mt-1">
              ¿Estás seguro de eliminar{' '}
              <span className="font-medium text-content-secondary">{product.description}</span>?
              Esta acción lo marcará como inactivo.
            </p>
          </div>
        </div>

        <div className="flex justify-end gap-3 mt-6">
          <button type="button" onClick={onCancel} className="btn-secondary px-4 py-2 text-sm">
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isPending}
            className="btn-danger px-4 py-2 text-sm"
          >
            {isPending ? 'Eliminando...' : 'Sí, eliminar'}
          </button>
        </div>
      </div>
    </div>
  )
}
