import { useGoBack } from '@/hooks/useGoBack'
import { BackLink, DetailField, PaymentDaysCell, StatusBadge } from '@/components/shared'
import { useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Wallet, CreditCard, FileText, PiggyBank } from 'lucide-react'
import { getSupplierStatement } from '../api'
import { formatCOP, docNumber } from '@/lib/format'
import { formatDate } from '../accounts-payable.utils'
import { DOCUMENT_TYPE_LABELS, STATUS_LABELS } from '../accounts-payable.constants'

export default function AccountsPayableSupplierStatementPage() {
  const { supplierId } = useParams<{ supplierId: string }>()
  const navigate = useNavigate()
  const goBack = useGoBack('/accounts-payable')

  const {
    data: statement,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['accounts-payable', 'suppliers', supplierId, 'statement'],
    queryFn: () => getSupplierStatement(supplierId!),
    staleTime: 5 * 60 * 1000,
    enabled: Boolean(supplierId),
  })

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-surface-hover animate-pulse" />
          <div className="w-48 h-7 rounded-lg bg-surface-hover animate-pulse" />
        </div>
        <div className="card-hard p-4 sm:p-6 space-y-4">
          {[...Array(4)].map((_, index) => (
            <div
              key={index}
              className="h-6 rounded-lg bg-surface-hover animate-pulse"
              style={{ width: `${60 + index * 10}%` }}
            />
          ))}
        </div>
        <div className="card-hard p-4 sm:p-6 space-y-3">
          {[...Array(4)].map((_, index) => (
            <div key={index} className="h-10 rounded-lg bg-surface-hover animate-pulse" />
          ))}
        </div>
      </div>
    )
  }

  if (isError || !statement) {
    return (
      <div className="space-y-4">
        <BackLink onBack={goBack} />
        <div className="card-hard p-6 sm:p-8 text-center">
          <Wallet className="w-12 h-12 text-content-faint mx-auto mb-3" />
          <p className="text-content-secondary mb-3">Error al cargar el estado de cuenta</p>
          <button onClick={() => refetch()} className="text-sm link-plain">
            Intentar de nuevo
          </button>
        </div>
      </div>
    )
  }

  const { supplier, totals, payables } = statement
  const totalDebt = Number(totals.totalDebt)
  const totalPaid = Number(totals.totalPaid)
  const totalBalance = Number(totals.totalBalance)
  const availableCredit = Number(totals.availableCredit)

  return (
    <div className="space-y-6 pb-10">
      {/* Back */}
      <BackLink onBack={goBack} />

      {/* Header card */}
      <div className="card-hard p-4 sm:p-6">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-xl flex items-center justify-center text-white font-bold shrink-0 gradient-user">
            {supplier.name[0]?.toUpperCase() ?? '?'}
          </div>
          <div>
            <h1 className="text-2xl text-content">{supplier.name}</h1>
            <p className="text-content-muted text-sm mt-1 font-accent">
              Estado de cuenta del proveedor
            </p>
          </div>
        </div>

        {/* Totals grid */}
        <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-5 border-t border-ui-divide pt-5">
          <DetailField icon={Wallet} label="Total debido" value={formatCOP(totalDebt)} money />

          <DetailField icon={CreditCard} label="Total pagado" value={formatCOP(totalPaid)} money />

          <DetailField
            icon={FileText}
            label="Saldo pendiente"
            value={formatCOP(totalBalance)}
            tone={totalBalance > 0 ? 'default' : 'success'}
            money
          />

          <DetailField
            icon={PiggyBank}
            label="Saldo a favor disponible"
            value={formatCOP(availableCredit)}
            money
          />
        </div>
      </div>

      {/* Payables table */}
      <div className="card-hard overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b-2 border-ui-border-medium">
          <h2 className="text-content font-semibold">Cuentas por pagar</h2>
          <p className="text-content-muted text-xs mt-0.5 font-accent">
            {payables.length} {payables.length === 1 ? 'documento' : 'documentos'}
          </p>
        </div>

        {payables.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <Wallet className="w-10 h-10 text-content-faint mb-2" />
            <p className="text-content-muted text-sm">Este proveedor no tiene cuentas por pagar</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b-2 border-ui-border-medium">
                  {[
                    'Documento',
                    'Marca',
                    'Fecha',
                    'Total',
                    'Pagado',
                    'Saldo',
                    'Último pago',
                    'Días',
                    'Estado',
                  ].map((label) => (
                    <th
                      key={label}
                      className="text-left text-xs font-semibold text-content-faint uppercase tracking-wider px-5 py-3"
                    >
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-ui-divide">
                {payables.map((payable) => (
                  <tr
                    key={payable.id}
                    onClick={() => navigate(`/accounts-payable/${payable.id}`)}
                    className="hover:bg-surface-raised transition-colors cursor-pointer"
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex flex-col">
                        <span className="font-mono text-xs font-medium text-content">
                          {docNumber(payable.document.type, payable.document.number)}
                        </span>
                        <span className="text-xs text-content-faint">
                          {DOCUMENT_TYPE_LABELS[payable.document.type] ?? payable.document.type}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-content-muted text-xs whitespace-nowrap">
                      {payable.document.brand?.name ?? '—'}
                    </td>
                    <td className="px-5 py-3.5 text-content-muted text-xs whitespace-nowrap">
                      {formatDate(payable.document.date)}
                    </td>
                    <td className="px-5 py-3.5 text-content font-semibold text-xs whitespace-nowrap">
                      {formatCOP(Number(payable.totalAmount))}
                    </td>
                    <td className="px-5 py-3.5 text-content font-semibold text-xs whitespace-nowrap">
                      {formatCOP(Number(payable.paidAmount))}
                    </td>
                    <td className="px-5 py-3.5 text-content font-semibold text-xs whitespace-nowrap">
                      {formatCOP(Number(payable.balance))}
                    </td>
                    <td className="px-5 py-3.5 text-content-muted text-xs whitespace-nowrap">
                      {formatDate(payable.lastPaymentDate)}
                    </td>
                    <td className="px-5 py-3.5 text-xs whitespace-nowrap">
                      <PaymentDaysCell days={payable.paymentDays} isOpen={payable.isPaymentOpen} />
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={payable.status} labels={STATUS_LABELS} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
