import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from 'recharts'
import { formatCOP } from '@/lib/format'
import type { SalesTrendPoint } from '../types'
import { AXIS_TICK, CHART_COLORS } from '../reports.constants'
import { formatCompact, formatShortDay } from '../reports.utils'
import { ChartTooltip } from './ChartTooltip'

export function TrendChart({ trend }: { trend: SalesTrendPoint[] }) {
  const renderContent = ({ active, payload }: TooltipContentProps) => {
    if (!active || !payload?.length) return null
    const point: SalesTrendPoint | undefined = payload[0]?.payload
    if (!point) return null
    return (
      <ChartTooltip>
        <p className="text-content font-semibold">{formatShortDay(point.date)}</p>
        <p>Ventas netas: {formatCOP(point.netSales)}</p>
        {point.netSales < 0 && (
          <p className="text-amber-600 dark:text-amber-400">Día con más devoluciones que ventas</p>
        )}
      </ChartTooltip>
    )
  }

  return (
    <div
      role="img"
      aria-label="Gráfico de área con las ventas netas diarias del período"
      className="h-64 w-full"
    >
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={trend} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke={CHART_COLORS.grid} strokeDasharray="3 3" />
          <XAxis
            dataKey="date"
            tick={AXIS_TICK}
            tickFormatter={formatShortDay}
            axisLine={false}
            tickLine={false}
            minTickGap={24}
          />
          <YAxis
            tick={AXIS_TICK}
            tickFormatter={formatCompact}
            axisLine={false}
            tickLine={false}
            width={56}
          />
          <ReferenceLine y={0} stroke={CHART_COLORS.axis} strokeDasharray="4 4" />
          <Tooltip content={renderContent} />
          <Area
            type="monotone"
            dataKey="netSales"
            stroke={CHART_COLORS.primary}
            strokeWidth={2}
            fill={CHART_COLORS.primarySoft}
            activeDot={{ r: 5 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
