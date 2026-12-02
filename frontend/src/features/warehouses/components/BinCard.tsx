import { Package } from 'lucide-react'
import { cn } from '@/lib/utils'
import { KebabMenu } from './KebabMenu'
import type { BinWithStock } from '../types'

export function BinCard({
  bin,
  canManage,
  binsEnabled,
  onSelect,
  onEdit,
}: {
  bin: BinWithStock
  canManage: boolean
  binsEnabled: boolean
  onSelect: () => void
  onEdit: () => void
}) {
  return (
    <div
      role="button"
      onClick={onSelect}
      className="flex items-center gap-2.5 px-3 py-2.5 rounded-md border-2 border-ui-border-medium bg-surface-raised hover:bg-surface-hover hover:border-brand-secondary transition-all group cursor-pointer"
    >
      <div className="w-7 h-7 rounded-lg flex items-center justify-center bg-brand-secondary/10 shrink-0">
        <Package className="w-3.5 h-3.5 text-brand-secondary" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-medium text-content truncate">Bulto {bin.code}</p>
        <p
          className={cn(
            'text-[10px] font-accent',
            bin.active ? 'text-brand-secondary' : 'text-content-muted',
          )}
        >
          {bin.active ? 'Activo' : 'Inactivo'}
        </p>
      </div>
      {canManage && binsEnabled && (
        <div onClick={(event) => event.stopPropagation()}>
          <KebabMenu onEdit={onEdit} />
        </div>
      )}
    </div>
  )
}
