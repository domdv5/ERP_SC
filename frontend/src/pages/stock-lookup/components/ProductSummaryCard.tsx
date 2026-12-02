import { Package } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { ProductLocationsResult } from '@/types/product.types'

interface ProductSummaryCardProps {
  product: ProductLocationsResult['product']
  totalBinQuantity: number
}

const UNIT_LABELS: Record<ProductLocationsResult['product']['unitOfMeasure'], string> = {
  unidad: 'Unidad',
  docena: 'Docena',
}

export function ProductSummaryCard({ product, totalBinQuantity }: ProductSummaryCardProps) {
  return (
    <div className="card-hard p-4 sm:p-5">
      <div className="flex items-start gap-4">
        <div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 selected-ink">
          <Package className="w-5 h-5" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="font-mono text-xs font-medium text-content-muted">{product.code}</p>
            <span
              className={cn(
                'pill-stamp',
                product.active
                  ? 'bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-400'
                  : 'bg-surface-hover text-content-muted',
              )}
            >
              {product.active ? 'Activo' : 'Inactivo'}
            </span>
          </div>
          <h2 className="text-lg text-content mt-1">{product.description}</h2>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-xs text-content-muted font-accent">
            <span>Marca: {product.brand.name}</span>
            <span>Unidad: {UNIT_LABELS[product.unitOfMeasure]}</span>
          </div>
        </div>
        <div className="text-right shrink-0">
          <p className="text-2xl font-display tabular-nums text-content">
            {totalBinQuantity.toLocaleString('es-CO')}
          </p>
          <p className="text-xs text-content-faint font-accent">en bultos</p>
        </div>
      </div>
    </div>
  )
}
