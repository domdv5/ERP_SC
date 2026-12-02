import { useMemo } from 'react'
import { Info, ShoppingBag, UserRound } from 'lucide-react'
import { formatCOP } from '@/lib/format'
import type { DateRangeValue } from '@/lib/date-range'
import { useSalesBySellerReport } from '../hooks/useReportQueries'
import { ReportCard } from './ReportCard'
import { TrendChart } from './TrendChart'
import { SellerRanking } from './SellerRanking'

export function SalesSection({ from, to }: DateRangeValue) {
  const { data, isLoading, isError, isPlaceholderData, refetch } = useSalesBySellerReport({
    from,
    to,
  })
  const retry = () => void refetch()

  const ranking = useMemo(
    () => [...(data?.sellers ?? [])].sort((first, second) => second.netSales - first.netSales),
    [data],
  )
  const scale = useMemo(() => Math.max(1, ...ranking.map((seller) => seller.grossSales)), [ranking])
  const hasTrendData = (data?.trend ?? []).some((point) => point.netSales !== 0)
  const unassignedReturns = data?.unassignedReturns ?? 0

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
      <ReportCard
        title="Tendencia de ventas netas"
        subtitle="¿Cómo se comportan las ventas día a día? Un día bajo cero tuvo más devoluciones que ventas."
        isLoading={isLoading}
        isError={isError}
        onRetry={retry}
        isEmpty={!hasTrendData}
        emptyIcon={ShoppingBag}
        emptyTitle="Sin ventas en el período"
        emptyDescription="Prueba con un rango más amplio"
        isRefreshing={isPlaceholderData}
      >
        <TrendChart trend={data?.trend ?? []} />
      </ReportCard>

      <ReportCard
        title="Ventas por vendedora"
        subtitle="¿Quién vende más, y cuánto se les devuelve? Verde = neto, ámbar = devoluciones."
        isLoading={isLoading}
        isError={isError}
        onRetry={retry}
        isEmpty={ranking.length === 0}
        emptyIcon={UserRound}
        emptyTitle="Sin ventas por vendedora"
        emptyDescription="No hay ventas con vendedora asignada en el período"
        isRefreshing={isPlaceholderData}
      >
        <SellerRanking sellers={ranking} scale={scale} />
        {unassignedReturns > 0 && (
          <div className="mt-4 pt-3 border-t border-ui-divide flex items-center gap-2 text-xs text-content-muted">
            <span>
              Devoluciones sin asignar:{' '}
              <span className="font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                {formatCOP(unassignedReturns)}
              </span>
            </span>
            <span className="relative group">
              <button
                type="button"
                aria-label="¿Qué son las devoluciones sin asignar?"
                className="p-0.5 rounded text-content-faint hover:text-content focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-secondary/40"
              >
                <Info className="w-3.5 h-3.5" />
              </button>
              <span
                role="tooltip"
                className="hidden group-hover:block group-focus-within:block absolute bottom-full right-0 mb-2 w-64 max-w-[80vw] rounded-xl border border-ui-border-medium bg-surface px-3 py-2 shadow-md text-xs text-content-secondary z-10"
              >
                Devoluciones registradas sin vendedora. Como la devolución no enlaza la venta
                original, no se pueden descontar a nadie en el ranking; sí restan de las ventas
                netas totales.
              </span>
            </span>
          </div>
        )}
      </ReportCard>
    </div>
  )
}
