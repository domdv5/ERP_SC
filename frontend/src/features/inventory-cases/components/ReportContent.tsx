import { formatCOP } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { InventoryCaseReport } from '../types'
import { formatPercent, formatUnits, getCauseLabel } from '../inventory-cases.utils'
import { BarRow } from './BarRow'
import { TotalCard } from './TotalCard'

export function ReportContent({ report }: { report: InventoryCaseReport }) {
  const { totals, byCause, byWarehouse, topProducts } = report
  const maxCause = Math.max(0, ...byCause.map((row) => row.count))
  const maxWarehouse = Math.max(0, ...byWarehouse.map((row) => row.count))

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        <TotalCard
          label="Casos"
          value={formatUnits(totals.cases)}
          hint={`${formatUnits(totals.closed)} cerrados · ${formatUnits(totals.open)} abiertos`}
        />
        <TotalCard
          label="Unidades ajustadas"
          value={formatUnits(totals.units)}
          hint="Entradas por «negativo»"
        />
        <TotalCard
          label="Costo aproximado"
          value={formatCOP(totals.approxCost)}
          hint="Unidades ajustadas a su costo"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card-hard p-4 sm:p-5 space-y-3" aria-labelledby="causes-title">
          <div>
            <h2 id="causes-title" className="text-lg text-content">
              Causas más frecuentes
            </h2>
            <p className="text-xs text-content-muted font-accent">
              Casos cerrados por causa · % sobre {formatUnits(totals.closed)} cerrados
            </p>
          </div>
          {byCause.length === 0 ? (
            <p className="text-sm text-content-muted">Aún no hay casos cerrados en este periodo.</p>
          ) : (
            <ol className="space-y-2.5">
              {byCause.map((row) => (
                <BarRow
                  key={row.cause}
                  label={getCauseLabel(row.cause)}
                  value={row.count}
                  max={maxCause}
                  right={
                    <>
                      <b className="text-content">{row.count}</b>{' '}
                      <span className="text-xs text-content-muted">
                        {formatPercent(row.count, totals.closed)}
                      </span>
                    </>
                  }
                />
              ))}
            </ol>
          )}
          {totals.open > 0 && (
            <p className="text-xs text-content-muted border-t-2 border-ui-border pt-2">
              Sin causa aún (abiertos): <b className="text-content">{formatUnits(totals.open)}</b>
            </p>
          )}
        </section>

        <section className="card-hard p-4 sm:p-5 space-y-3" aria-labelledby="warehouses-title">
          <div>
            <h2 id="warehouses-title" className="text-lg text-content">
              Casos por bodega
            </h2>
            <p className="text-xs text-content-muted font-accent">
              Cantidad de casos y costo de lo ajustado
            </p>
          </div>
          {byWarehouse.length === 0 ? (
            <p className="text-sm text-content-muted">Sin casos en este periodo.</p>
          ) : (
            <ol className="space-y-2.5">
              {byWarehouse.map((row) => (
                <BarRow
                  key={row.warehouseId}
                  label={row.name}
                  value={row.count}
                  max={maxWarehouse}
                  right={
                    <>
                      <b className="text-content">{row.count}</b>{' '}
                      <span className="text-xs text-content-muted">
                        {formatCOP(row.approxCost)}
                      </span>
                    </>
                  }
                />
              ))}
            </ol>
          )}
        </section>
      </div>

      <section className="card-hard overflow-hidden" aria-labelledby="products-title">
        <div className="px-5 py-4 border-b-2 border-ui-border-medium">
          <h2 id="products-title" className="text-lg text-content">
            Productos con más casos
          </h2>
        </div>
        {topProducts.length === 0 ? (
          <p className="px-5 py-6 text-sm text-content-muted">Sin casos en este periodo.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm whitespace-nowrap">
              <thead>
                <tr className="border-b border-ui-border">
                  {['Producto', 'Casos', 'Unidades', 'Costo aprox.', 'Causa principal'].map(
                    (header, index) => (
                      <th
                        key={header}
                        className={cn(
                          'text-xs font-semibold text-content-faint uppercase tracking-wider px-4 py-3',
                          index === 0 || index === 4 ? 'text-left' : 'text-right',
                        )}
                      >
                        {header}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-ui-divide">
                {topProducts.map((row) => (
                  <tr key={row.productId}>
                    <td className="px-4 py-3 text-content">
                      <span className="font-mono text-xs font-semibold">{row.code}</span>{' '}
                      <span className="text-content-secondary">{row.description}</span>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-content">{row.count}</td>
                    <td className="px-4 py-3 text-right text-content-secondary">
                      {formatUnits(row.units)}
                    </td>
                    <td className="px-4 py-3 text-right text-content-secondary">
                      {formatCOP(row.approxCost)}
                    </td>
                    <td className="px-4 py-3 text-content-secondary">
                      {row.mostCommonCause ? getCauseLabel(row.mostCommonCause) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
}
