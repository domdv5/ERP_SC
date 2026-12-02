import { useState } from 'react'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { CalendarRange, ClipboardList } from 'lucide-react'
import { getInventoryCaseReport } from '../api'
import { EmptyState, ErrorState } from '@/components/shared'
import { cn } from '@/lib/utils'
import { DEFAULT_RANGE, PRESET_OPTIONS, getRangeError, resolvePreset } from '@/lib/date-range'
import { InventoryCasesTabs } from '../components/InventoryCasesTabs'
import { ReportContent } from '../components/ReportContent'
import { ReportSkeleton } from '../components/ReportSkeleton'
import { useCaseWarehouses } from '../hooks/useCaseWarehouses'

const FILTER_INPUT_CLASS = 'input-hard px-2.5 py-1.5 text-sm max-w-full'

export default function InventoryCasesReportPage() {
  const { warehouses } = useCaseWarehouses()
  const [range, setRange] = useState(DEFAULT_RANGE)
  const [warehouseId, setWarehouseId] = useState('')

  const rangeError = getRangeError(range)

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['inventory-cases', 'report', range.from, range.to, warehouseId],
    queryFn: () =>
      getInventoryCaseReport({
        from: range.from,
        to: range.to,
        warehouseId: warehouseId || undefined,
      }),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60 * 1000,
    enabled: !rangeError,
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl text-content">Diferencias de inventario</h1>
        <p className="text-sm text-content-muted font-accent mt-1">
          Por qué falta stock: las causas que se repiten, dónde y con qué productos.
        </p>
      </div>

      <InventoryCasesTabs />

      <div className="card-hard p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <div className="flex items-center gap-2 flex-wrap">
            <CalendarRange className="w-4 h-4 text-content-faint" aria-hidden="true" />
            <div
              role="group"
              aria-label="Periodo"
              className="inline-flex max-w-full flex-wrap items-center gap-1 p-1 rounded-md bg-surface-raised border-2 border-ui-border-medium"
            >
              {PRESET_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={range.preset === option.value}
                  onClick={() => setRange({ preset: option.value, ...resolvePreset(option.value) })}
                  className={cn(
                    'px-3 py-1.5 rounded-sm border-2 text-sm font-medium transition-colors',
                    range.preset === option.value
                      ? 'font-semibold selected-ink'
                      : 'border-transparent text-content-muted hover:text-content',
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <label className="flex items-center gap-1.5 text-xs text-content-muted">
              Desde
              <input
                type="date"
                value={range.from}
                max={range.to || undefined}
                onChange={(event) =>
                  setRange({ ...range, preset: 'custom', from: event.target.value })
                }
                className={FILTER_INPUT_CLASS}
              />
            </label>
            <label className="flex items-center gap-1.5 text-xs text-content-muted">
              Hasta
              <input
                type="date"
                value={range.to}
                min={range.from || undefined}
                onChange={(event) =>
                  setRange({ ...range, preset: 'custom', to: event.target.value })
                }
                className={FILTER_INPUT_CLASS}
              />
            </label>
          </div>

          <select
            value={warehouseId}
            onChange={(event) => setWarehouseId(event.target.value)}
            aria-label="Bodega"
            className={FILTER_INPUT_CLASS}
          >
            <option value="">Todas las bodegas</option>
            {warehouses.map((warehouse) => (
              <option key={warehouse.id} value={warehouse.id}>
                {warehouse.name}
              </option>
            ))}
          </select>
        </div>
        {rangeError && (
          <p role="alert" className="text-xs text-red-500">
            {rangeError}
          </p>
        )}
      </div>

      {isError && !rangeError && (
        <div className="card-hard">
          <ErrorState message="Error al cargar el informe" onRetry={refetch} />
        </div>
      )}

      {isLoading && !rangeError && <ReportSkeleton />}

      {!rangeError && data && data.totals.cases === 0 && (
        <div className="card-hard">
          <EmptyState
            icon={ClipboardList}
            title="Sin casos en este periodo"
            description="Prueba con otro rango de fechas o bodega"
          />
        </div>
      )}

      {!rangeError && data && data.totals.cases > 0 && <ReportContent report={data} />}
    </div>
  )
}
