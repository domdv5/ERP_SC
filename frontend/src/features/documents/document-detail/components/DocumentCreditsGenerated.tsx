import { useNavigate } from 'react-router-dom'
import { ArrowRight, Wallet } from 'lucide-react'
import type { DocumentDetail } from '../../types'
import { DocumentOpenButton } from '../../components/DocumentOpenButton'
import { cn } from '@/lib/utils'
import { formatCOP, formatBogotaDateLong } from '@/lib/format'
import { creditStatusBadgeFor } from '../../documents.utils'
import { useCanSeeDocumentType } from '../hooks/useCanSeeDocumentType'

interface DocumentCreditsGeneratedProps {
  doc: DocumentDetail
}

export function DocumentCreditsGenerated({ doc }: DocumentCreditsGeneratedProps) {
  const navigate = useNavigate()
  const canSeeType = useCanSeeDocumentType()

  // Solo devoluciones en venta con modalidad que deja saldo (nada en "devolución de dinero").
  if (doc.type !== 'DVV' || !doc.customerCredits || doc.customerCredits.length === 0) return null

  return (
    <div className="card-hard overflow-hidden">
      <div className="px-6 py-4 border-b border-ui-divide">
        <h2 className="text-base text-content">Saldo a favor generado</h2>
        <p className="text-[13px] text-content-muted font-accent mt-0.5">
          Notas de saldo a favor que esta devolución creó para el cliente
        </p>
      </div>
      <div className="p-6 space-y-4">
        {doc.customerCredits.map((credit) => {
          const creditBadge = creditStatusBadgeFor(credit.status)
          return (
            <div
              key={credit.id}
              className="rounded-xl border border-ui-border bg-surface-raised p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-fuchsia-100 dark:bg-fuchsia-500/20 flex items-center justify-center shrink-0">
                    <Wallet className="w-4 h-4 text-fuchsia-700 dark:text-fuchsia-400" />
                  </div>
                  <div>
                    <p className="text-[13px] text-content-muted font-accent">Generado</p>
                    <p className="text-sm text-content font-mono">
                      {formatCOP(Number(credit.amount))}
                    </p>
                  </div>
                </div>
                <div>
                  <p className="text-[13px] text-content-muted font-accent">Disponible</p>
                  <p className="text-sm text-content font-mono">
                    {formatCOP(Number(credit.balance))}
                  </p>
                </div>
                <span className={cn('pill-stamp', creditBadge.className)}>{creditBadge.label}</span>
              </div>
              {credit.applications.length > 0 && (
                <div className="mt-3 border-t border-ui-divide pt-3 space-y-1.5">
                  <p className="text-[13px] text-content-muted font-accent">Aplicado en</p>
                  {credit.applications.map((application) => (
                    <DocumentOpenButton
                      key={application.id}
                      canView={
                        application.saleDocument !== null &&
                        canSeeType(application.saleDocument.type)
                      }
                      onOpen={() => navigate(`/documents/${application.saleDocumentId}`)}
                      className="flex items-center gap-2 text-sm"
                    >
                      <ArrowRight className="w-3.5 h-3.5" />
                      {formatCOP(Number(application.amount))} ·{' '}
                      {formatBogotaDateLong(application.appliedAt)}
                    </DocumentOpenButton>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
