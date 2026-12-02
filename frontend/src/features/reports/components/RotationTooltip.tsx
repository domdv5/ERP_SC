import { formatCOP } from '@/lib/format'
import type { RotationRow } from '../types'
import { formatNumber } from '../reports.utils'

export function RotationTooltip({ row }: { row: RotationRow }) {
  return (
    <>
      <p className="text-content font-semibold">
        {row.code} · {row.description}
      </p>
      <p>Unidades vendidas netas: {formatNumber(row.unitsSold)}</p>
      <p>Monto vendido: {formatCOP(row.salesAmount)}</p>
      <p>Stock actual: {formatNumber(row.stock)}</p>
      {row.unitsSold < 0 && (
        <p className="text-amber-600 dark:text-amber-400">Más devoluciones que ventas</p>
      )}
    </>
  )
}
