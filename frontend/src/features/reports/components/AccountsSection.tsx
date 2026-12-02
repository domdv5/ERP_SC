import { Scale, Users } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/stores/auth.store'
import { formatCOP } from '@/lib/format'
import type { ThirdPartyBalanceRow } from '../types'
import { CHART_COLORS } from '../reports.constants'
import { formatCompact } from '../reports.utils'
import { useAccountsReport } from '../hooks/useReportQueries'
import { ReportCard } from './ReportCard'
import { HorizontalBarChart } from './HorizontalBarChart'
import { BalancePanel } from './BalancePanel'

export function AccountsSection() {
  const navigate = useNavigate()
  const canOpenSupplier = useAuthStore((state) => state.hasPermission('ap.read'))
  const canOpenClient = useAuthStore((state) => state.hasPermission('ar.read'))
  const { data, isLoading, isError, refetch } = useAccountsReport()

  const renderBalanceTooltip = (row: ThirdPartyBalanceRow) => (
    <>
      <p className="text-content font-semibold">{row.name}</p>
      <p>Saldo: {formatCOP(row.balance)}</p>
    </>
  )

  const retry = () => void refetch()

  return (
    <div className="space-y-4">
      <ReportCard
        title="Estado de cuenta"
        subtitle="¿Cuánto debemos y cuánto nos deben, y cuánto de eso ya está saldado?"
        isLoading={isLoading}
        isError={isError}
        onRetry={retry}
        isEmpty={!data}
        emptyIcon={Scale}
        emptyTitle="Sin cuentas registradas"
        emptyDescription="Aquí verás el saldo por pagar y por cobrar"
      >
        {data && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <BalancePanel
              label="Por pagar (proveedores)"
              paidLabel="Pagado"
              totals={data.payable}
              color={CHART_COLORS.payable}
            />
            <BalancePanel
              label="Por cobrar (clientes)"
              paidLabel="Cobrado"
              totals={data.receivable}
              color={CHART_COLORS.primary}
            />
          </div>
        )}
      </ReportCard>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <ReportCard
          title="Proveedores con mayor saldo"
          subtitle={
            canOpenSupplier
              ? '¿A quién le debemos más? Clic en una barra abre su estado de cuenta.'
              : '¿A quién le debemos más?'
          }
          isLoading={isLoading}
          isError={isError}
          onRetry={retry}
          isEmpty={(data?.topSuppliers.length ?? 0) === 0}
          emptyIcon={Users}
          emptyTitle="Sin saldos por pagar"
          emptyDescription="No hay deudas abiertas con proveedores"
        >
          <HorizontalBarChart
            data={data?.topSuppliers ?? []}
            getLabel={(row) => row.name}
            getValue={(row) => row.balance}
            getColor={() => CHART_COLORS.payable}
            renderTooltip={renderBalanceTooltip}
            onBarClick={
              canOpenSupplier
                ? (row) => navigate(`/accounts-payable/suppliers/${row.thirdPartyId}`)
                : undefined
            }
            ariaLabel="Gráfico de barras con los proveedores de mayor saldo por pagar"
            formatTick={formatCompact}
            labelWidth={140}
          />
        </ReportCard>

        <ReportCard
          title="Clientes con mayor saldo"
          subtitle={
            canOpenClient
              ? '¿Quién nos debe más? Clic en una barra abre su estado de cuenta.'
              : '¿Quién nos debe más? Es donde conviene priorizar el cobro.'
          }
          isLoading={isLoading}
          isError={isError}
          onRetry={retry}
          isEmpty={(data?.topCustomers.length ?? 0) === 0}
          emptyIcon={Users}
          emptyTitle="Sin saldos por cobrar"
          emptyDescription="No hay cartera abierta con clientes"
        >
          <HorizontalBarChart
            data={data?.topCustomers ?? []}
            getLabel={(row) => row.name}
            getValue={(row) => row.balance}
            renderTooltip={renderBalanceTooltip}
            onBarClick={
              canOpenClient
                ? (row) => navigate(`/accounts-receivable/clients/${row.thirdPartyId}`)
                : undefined
            }
            ariaLabel="Gráfico de barras con los clientes de mayor saldo por cobrar"
            formatTick={formatCompact}
            labelWidth={140}
          />
        </ReportCard>
      </div>
    </div>
  )
}
