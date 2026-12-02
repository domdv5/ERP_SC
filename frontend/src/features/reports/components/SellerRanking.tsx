import { formatCOP } from '@/lib/format'
import type { SellerSalesRow } from '../types'
import { CHART_COLORS } from '../reports.constants'
import { formatNumber } from '../reports.utils'

export function SellerRanking({ sellers, scale }: { sellers: SellerSalesRow[]; scale: number }) {
  return (
    <ol className="space-y-3" aria-label="Ranking de vendedoras por ventas netas">
      {sellers.map((seller, index) => {
        const returnsPart = Math.min(seller.returns, seller.grossSales)
        const netPart = Math.max(seller.netSales, 0)
        return (
          <li key={seller.sellerId} className="min-w-0">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-content text-sm truncate">
                <span className="text-content-faint tabular-nums mr-2">{index + 1}</span>
                {seller.name}
              </p>
              <p
                className={
                  seller.netSales < 0
                    ? 'text-amber-600 dark:text-amber-400 text-sm font-semibold tabular-nums shrink-0'
                    : 'text-content text-sm font-semibold tabular-nums shrink-0'
                }
              >
                {formatCOP(seller.netSales)}
              </p>
            </div>
            <div
              role="img"
              aria-label={`${seller.name}: ventas ${formatCOP(seller.grossSales)}, devoluciones ${formatCOP(seller.returns)}`}
              className="mt-1 flex h-2.5 rounded-full bg-surface-hover overflow-hidden"
              style={{ width: `${Math.max(2, (seller.grossSales / scale) * 100)}%` }}
            >
              <div
                className="h-full"
                style={{
                  width: `${seller.grossSales > 0 ? (netPart / seller.grossSales) * 100 : 0}%`,
                  backgroundColor: CHART_COLORS.primary,
                }}
              />
              <div
                className="h-full"
                style={{
                  width: `${seller.grossSales > 0 ? (returnsPart / seller.grossSales) * 100 : 0}%`,
                  backgroundColor: CHART_COLORS.warning,
                }}
              />
            </div>
            <p className="text-content-muted text-xs mt-1">
              Ventas {formatCOP(seller.grossSales)} · Devoluciones {formatCOP(seller.returns)} ·{' '}
              {formatNumber(seller.documentCount)} documentos
            </p>
          </li>
        )
      })}
    </ol>
  )
}
