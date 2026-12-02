import { Warehouse, Store, Plus, Package, FolderOpen, ChevronRight, Boxes } from 'lucide-react'
import { cn } from '@/lib/utils'
import { EmptyState, ErrorState } from '@/components/shared'
import { KebabMenu } from './KebabMenu'
import { DetailSkeleton } from './DetailSkeleton'
import { ZoneSummaryCard } from './ZoneSummaryCard'
import { BinCard } from './BinCard'
import type { WarehouseDetail, ZoneWithBins, BinWithStock, Selection } from '../types'

interface DetailPanelProps {
  selection: Selection | null
  warehouseDetail?: WarehouseDetail
  isLoading: boolean
  isError: boolean
  onRetry: () => void
  canManage: boolean
  /** Los bultos solo existen en bodegas `type: 'warehouse'`; en `store` se ocultan todos sus controles. */
  binsEnabled: boolean
  onSelect: (next: Selection | null) => void
  onEditWarehouse: () => void
  onAddZone: () => void
  onEditZone: (zone: ZoneWithBins) => void
  onAddBin: (zone: ZoneWithBins) => void
  onEditBin: (bin: BinWithStock, zone: ZoneWithBins) => void
}

export function DetailPanel({
  selection,
  warehouseDetail,
  isLoading,
  isError,
  onRetry,
  canManage,
  binsEnabled,
  onSelect,
  onEditWarehouse,
  onAddZone,
  onEditZone,
  onAddBin,
  onEditBin,
}: DetailPanelProps) {
  if (!selection) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-4 text-center px-8 py-20">
        <div className="w-16 h-16 rounded-2xl gradient-dark flex items-center justify-center">
          <Boxes className="w-8 h-8 text-white/30" />
        </div>
        <div className="space-y-1">
          <p className="text-sm font-medium text-content">Selecciona una ubicación</p>
          <p className="text-xs text-content-muted font-accent max-w-xs">
            Elige una bodega en el menú lateral para ver su detalle
          </p>
        </div>
      </div>
    )
  }

  if (isError) {
    return <ErrorState message="Error al cargar la bodega" onRetry={onRetry} />
  }

  if (isLoading || !warehouseDetail) {
    return <DetailSkeleton />
  }

  const warehouse = warehouseDetail

  if (selection.kind === 'warehouse') {
    const TypeIcon = warehouse.type === 'store' ? Store : Warehouse
    const totalBins = warehouse.zones.reduce((total, zone) => total + zone.bins.length, 0)
    const typeBadge =
      warehouse.type === 'store'
        ? 'bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-400'
        : 'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-400'
    const typeLabel = warehouse.type === 'store' ? 'Almacén' : 'Bodega'

    return (
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl gradient-dark flex items-center justify-center shrink-0">
            <TypeIcon className="w-6 h-6 text-white/70" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-2xl text-content">{warehouse.name}</h1>
              <span className={cn('pill-stamp shrink-0', typeBadge)}>{typeLabel}</span>
              <span
                className={cn(
                  'pill-stamp shrink-0',
                  warehouse.active
                    ? 'bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-400'
                    : 'bg-surface-hover text-content-muted',
                )}
              >
                {warehouse.active ? 'Activa' : 'Inactiva'}
              </span>
            </div>
            <p className="text-content-muted text-sm mt-0.5 font-accent">
              {binsEnabled ? 'Zonas y bultos de almacenamiento' : 'Zonas de almacenamiento'}
            </p>
          </div>
          {canManage && <KebabMenu onEdit={onEditWarehouse} />}
        </div>

        {/* Stats strip */}
        <div className="card-hard overflow-hidden">
          <div className="flex flex-col sm:flex-row divide-y sm:divide-y-0 sm:divide-x divide-ui-divide">
            {[
              { label: 'Zonas', value: warehouse.zones.length, Icon: FolderOpen, isText: false },
              // La stat "Bultos" no aplica a bodegas `store` (nunca tienen bultos).
              ...(binsEnabled
                ? [{ label: 'Bultos', value: totalBins, Icon: Package, isText: false }]
                : []),
              {
                label: 'Estado',
                value: warehouse.active ? 'Activa' : 'Inactiva',
                Icon: TypeIcon,
                isText: true,
              },
            ].map((stat) => (
              <div key={stat.label} className="flex-1 flex items-center gap-3 px-5 py-4">
                <div className="w-9 h-9 rounded-xl bg-brand-secondary/10 flex items-center justify-center shrink-0">
                  <stat.Icon className="w-4 h-4 text-brand-secondary" />
                </div>
                <div>
                  <p className="text-xs text-content-muted font-accent">{stat.label}</p>
                  {stat.isText ? (
                    <p className="text-sm font-medium text-content mt-0.5">{stat.value}</p>
                  ) : (
                    <p className="text-2xl leading-tight font-display tabular-nums text-content">
                      {stat.value}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Zones list */}
        <div className="card-hard overflow-hidden">
          <div className="px-5 py-4 border-b border-ui-border flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-content">Zonas</p>
              <p className="text-xs text-content-faint font-accent mt-0.5">
                {warehouse.zones.length === 0
                  ? 'Sin zonas registradas'
                  : binsEnabled
                    ? `${warehouse.zones.length} zonas · ${totalBins} bultos en total`
                    : `${warehouse.zones.length} ${warehouse.zones.length === 1 ? 'zona' : 'zonas'}`}
              </p>
            </div>
            {canManage && (
              <button
                onClick={onAddZone}
                className="btn-primary flex items-center gap-2 px-3 py-1.5 text-sm"
              >
                <Plus className="w-3.5 h-3.5" />
                Nueva zona
              </button>
            )}
          </div>
          <div className="p-4 space-y-3">
            {warehouse.zones.length === 0 ? (
              <EmptyState
                icon={FolderOpen}
                title="Sin zonas en esta bodega"
                description="Crea la primera zona para empezar a organizar el almacenamiento"
              />
            ) : (
              warehouse.zones.map((zone) => (
                <ZoneSummaryCard
                  key={zone.id}
                  zone={zone}
                  canManage={canManage}
                  binsEnabled={binsEnabled}
                  onSelect={() =>
                    onSelect({ kind: 'zone', warehouseId: warehouse.id, zoneId: zone.id })
                  }
                  onEdit={() => onEditZone(zone)}
                  onAddBin={() => onAddBin(zone)}
                />
              ))
            )}
          </div>
        </div>
      </div>
    )
  }

  if (selection.kind === 'zone') {
    const zone = warehouse.zones.find((item) => item.id === selection.zoneId)
    if (!zone) {
      return (
        <EmptyState
          icon={FolderOpen}
          title="Zona no encontrada"
          description="Es posible que haya sido eliminada o que el enlace sea incorrecto"
        />
      )
    }

    return (
      <div className="space-y-6">
        {/* Breadcrumb */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-content-faint font-accent">
          <button
            onClick={() => onSelect({ kind: 'warehouse', warehouseId: warehouse.id })}
            className="hover:text-content-secondary transition-colors"
          >
            {warehouse.name}
          </button>
          <ChevronRight className="w-3 h-3" />
          <span className="text-content-secondary">{zone.name}</span>
        </div>

        {/* Header */}
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-brand-secondary/10 flex items-center justify-center shrink-0">
            <FolderOpen className="w-6 h-6 text-brand-secondary" />
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="text-2xl text-content">{zone.name}</h1>
            {binsEnabled && (
              <p className="text-content-muted text-sm mt-0.5 font-accent">
                {zone.bins.length === 0
                  ? 'Sin bultos'
                  : `${zone.bins.length} ${zone.bins.length === 1 ? 'bulto' : 'bultos'}`}
              </p>
            )}
          </div>
          {canManage && <KebabMenu onEdit={() => onEditZone(zone)} />}
        </div>

        {/* Bins grid — las bodegas `store` no tienen bultos; solo se llega acá por URL directa. */}
        {binsEnabled && (
          <div className="card-hard overflow-hidden">
            <div className="px-5 py-4 border-b border-ui-border flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-medium text-content">Bultos</p>
              {canManage && (
                <button
                  onClick={() => onAddBin(zone)}
                  className="btn-primary flex items-center gap-1.5 px-3 py-1.5 text-sm"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Nuevo bulto
                </button>
              )}
            </div>
            <div className="p-4">
              {zone.bins.length === 0 ? (
                <EmptyState
                  icon={Package}
                  title="Sin bultos en esta zona"
                  description="Crea el primer bulto para asignar ubicaciones de stock"
                />
              ) : (
                // A diferencia del selector de traslados, este panel lista TODOS los bultos sin filtrar por `occupied`: acá se gestiona la ubicación, no se elige un bulto libre.
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {zone.bins.map((bin) => (
                    <BinCard
                      key={bin.id}
                      bin={bin}
                      canManage={canManage}
                      binsEnabled={binsEnabled}
                      onSelect={() =>
                        onSelect({
                          kind: 'bin',
                          warehouseId: warehouse.id,
                          zoneId: zone.id,
                          binId: bin.id,
                        })
                      }
                      onEdit={() => onEditBin(bin, zone)}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    )
  }

  if (selection.kind === 'bin') {
    const zone = warehouse.zones.find((item) => item.id === selection.zoneId)
    const bin = zone?.bins.find((item) => item.id === selection.binId)

    if (!zone || !bin) {
      return (
        <EmptyState
          icon={Package}
          title="Bulto no encontrado"
          description="Es posible que haya sido eliminada o que el enlace sea incorrecto"
        />
      )
    }

    return (
      <div className="space-y-6">
        {/* Breadcrumb */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-content-faint font-accent">
          <button
            onClick={() => onSelect({ kind: 'warehouse', warehouseId: warehouse.id })}
            className="hover:text-content-secondary transition-colors"
          >
            {warehouse.name}
          </button>
          <ChevronRight className="w-3 h-3" />
          <button
            onClick={() => onSelect({ kind: 'zone', warehouseId: warehouse.id, zoneId: zone.id })}
            className="hover:text-content-secondary transition-colors"
          >
            {zone.name}
          </button>
          <ChevronRight className="w-3 h-3" />
          <span className="text-content-secondary">Bulto {bin.code}</span>
        </div>

        {/* Header */}
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-brand-secondary/10 flex items-center justify-center shrink-0">
            <Package className="w-6 h-6 text-brand-secondary" />
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="text-2xl text-content">Bulto {bin.code}</h1>
            <p className="text-content-muted text-sm mt-0.5 font-accent">
              Bulto de almacenamiento — {zone.name}
            </p>
          </div>
          {canManage && binsEnabled && <KebabMenu onEdit={() => onEditBin(bin, zone)} />}
        </div>

        {/* Info card */}
        <div className="card-hard overflow-hidden">
          <div className="px-5 py-4 border-b-2 border-ui-border-medium">
            <p className="text-sm font-medium text-content">Información</p>
          </div>
          <div className="divide-y divide-ui-divide">
            {[
              { label: 'Número', value: String(bin.code) },
              { label: 'Zona', value: zone.name },
              { label: 'Bodega', value: warehouse.name },
              { label: 'Estado', value: bin.active ? 'Activo' : 'Inactivo' },
            ].map((row) => (
              <div key={row.label} className="flex items-center justify-between px-5 py-3.5">
                <span className="text-xs text-content-muted font-accent">{row.label}</span>
                <span className="text-sm text-content">{row.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return null
}
