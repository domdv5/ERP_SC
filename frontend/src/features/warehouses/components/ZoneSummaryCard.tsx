import { FolderOpen, Plus, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { KebabMenu } from './KebabMenu'
import type { ZoneWithBins } from '../types'

export function ZoneSummaryCard({
  zone,
  canManage,
  binsEnabled,
  onSelect,
  onEdit,
  onAddBin,
}: {
  zone: ZoneWithBins
  canManage: boolean
  binsEnabled: boolean
  onSelect: () => void
  onEdit: () => void
  onAddBin: () => void
}) {
  // En una bodega `store` la zona nunca tiene bultos: la tarjeta deja de ser un drill-in
  // y queda como fila estática (solo el kebab de editar/desactivar sigue activo).
  const drillProps = binsEnabled ? { role: 'button' as const, onClick: onSelect } : {}

  return (
    <div
      {...drillProps}
      className={cn(
        'w-full flex items-center gap-3 px-4 py-3.5 rounded-md border-2 border-ui-border-medium bg-surface-raised',
        binsEnabled &&
          'hover:bg-surface-hover hover:border-brand-secondary transition-all cursor-pointer group',
      )}
    >
      <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 gradient-dark">
        <FolderOpen className="w-4 h-4 text-white/70" />
      </div>
      <div className="flex-1 min-w-0 text-left">
        <div className="flex items-center gap-2">
          <p className="font-medium text-sm text-content truncate">{zone.name}</p>
          {!zone.active && (
            <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-surface-hover text-content-muted shrink-0">
              Inactiva
            </span>
          )}
        </div>
        {binsEnabled && (
          <p className="text-xs text-content-faint font-accent">
            {zone.bins.length === 0
              ? 'Sin bultos'
              : `${zone.bins.length} ${zone.bins.length === 1 ? 'bulto' : 'bultos'}`}
          </p>
        )}
      </div>
      {binsEnabled && <ChevronRight className="w-4 h-4 text-content-faint shrink-0" />}
      {canManage && (
        <div
          className="flex items-center gap-0.5 shrink-0"
          onClick={(event) => event.stopPropagation()}
        >
          {binsEnabled && (
            <button
              type="button"
              onClick={onAddBin}
              title="Agregar bulto"
              className="p-1.5 rounded-lg text-content-faint hover:text-brand-secondary hover:bg-brand-secondary/10 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          )}
          <KebabMenu onEdit={onEdit} />
        </div>
      )}
    </div>
  )
}
