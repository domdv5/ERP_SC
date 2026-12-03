import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from 'recharts'
import type { RotationRow } from '../types'
import { AXIS_TICK, CHART_COLORS } from '../reports.constants'
import { formatCompact } from '../reports.utils'
import { ChartTooltip } from './ChartTooltip'
import { RotationTooltip } from './RotationTooltip'

export function StockVsSalesChart({ rows }: { rows: RotationRow[] }) {
  const renderContent = ({ active, payload }: TooltipContentProps) => {
    if (!active || !payload?.length) return null
    const row: RotationRow | undefined = payload[0]?.payload
    return row ? (
      <ChartTooltip>
        <RotationTooltip row={row} />
      </ChartTooltip>
    ) : null
  }

  return (
    <div
      role="img"
      aria-label="Gráfico de barras agrupadas: stock actual frente a unidades vendidas de los productos de menor rotación"
      style={{ height: rows.length * 52 + 56 }}
      className="w-full"
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid horizontal={false} stroke={CHART_COLORS.grid} strokeDasharray="3 3" />
          <XAxis
            type="number"
            tick={AXIS_TICK}
            tickFormatter={formatCompact}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="code"
            width={96}
            tick={AXIS_TICK}
            axisLine={false}
            tickLine={false}
            interval={0}
          />
          <Tooltip content={renderContent} cursor={{ fill: CHART_COLORS.cursor }} />
          <Legend verticalAlign="bottom" iconType="circle" wrapperStyle={{ fontSize: 12 }} />
          <Bar
            dataKey="stock"
            name="Stock actual"
            fill={CHART_COLORS.neutral}
            radius={[0, 6, 6, 0]}
            maxBarSize={14}
          />
          <Bar dataKey="unitsSold" name="Unidades vendidas" radius={[0, 6, 6, 0]} maxBarSize={14}>
            {rows.map((row) => (
              <Cell
                key={row.productId}
                fill={row.unitsSold < 0 ? CHART_COLORS.warning : CHART_COLORS.primary}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
