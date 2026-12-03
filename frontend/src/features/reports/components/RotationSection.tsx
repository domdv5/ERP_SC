import { PackageSearch } from 'lucide-react'
import type { DateRangeValue } from '@/lib/date-range'
import { CHART_COLORS } from '../reports.constants'
import { formatNumber } from '../reports.utils'
import { useRotationReport } from '../hooks/useReportQueries'
import { ReportCard } from './ReportCard'
import { HorizontalBarChart } from './HorizontalBarChart'
import { RotationTooltip } from './RotationTooltip'
import { StockVsSalesChart } from './StockVsSalesChart'

interface RotationSectionProps extends DateRangeValue {
  warehouseId: string | null
  warehouseName: string | null
}

export function RotationSection({ from, to, warehouseId, warehouseName }: RotationSectionProps) {
  const { data, isLoading, isError, isPlaceholderData, refetch } = useRotationReport(
    { from, to },
    warehouseId,
  )
  const scope = warehouseName ? `en ${warehouseName}` : 'en todas las bodegas'
  const top = data?.top ?? []
  const bottom = data?.bottom ?? []

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
      <ReportCard
        title="Mayor rotación"
        subtitle={`¿Qué productos se venden más ${scope}? Unidades netas (ventas − devoluciones) del período.`}
        isLoading={isLoading}
        isError={isError}
        onRetry={() => void refetch()}
        isEmpty={top.length === 0}
        emptyIcon={PackageSearch}
        emptyTitle="Sin ventas en el período"
        emptyDescription="Prueba con un rango más amplio u otra bodega"
        isRefreshing={isPlaceholderData}
      >
        <HorizontalBarChart
          data={top}
          getLabel={(row) => row.code}
          getValue={(row) => row.unitsSold}
          getColor={(row) => (row.unitsSold < 0 ? CHART_COLORS.warning : CHART_COLORS.primary)}
          renderTooltip={(row) => <RotationTooltip row={row} />}
          ariaLabel="Gráfico de barras con los productos de mayor rotación por unidades vendidas"
          formatTick={formatNumber}
          labelWidth={96}
        />
      </ReportCard>

      <ReportCard
        title="Menor rotación"
        subtitle={`¿Qué productos con stock casi no se mueven ${scope}? Compara existencias contra ventas.`}
        isLoading={isLoading}
        isError={isError}
        onRetry={() => void refetch()}
        isEmpty={bottom.length === 0}
        emptyIcon={PackageSearch}
        emptyTitle="Sin productos con stock"
        emptyDescription="No hay existencias para analizar en esta selección"
        isRefreshing={isPlaceholderData}
      >
        <StockVsSalesChart rows={bottom} />
      </ReportCard>
    </div>
  )
}
