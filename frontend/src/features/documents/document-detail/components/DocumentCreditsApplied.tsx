import { useNavigate } from 'react-router-dom'
import { ArrowRight, Wallet } from 'lucide-react'
import type { DocumentDetail } from '../../types'
import { DocumentOpenButton } from '../../components/DocumentOpenButton'
import { formatCOP, docNumber, formatBogotaDateLong } from '@/lib/format'
import { useCanSeeDocumentType } from '../hooks/useCanSeeDocumentType'

interface DocumentCreditsAppliedProps {
  doc: DocumentDetail
}

export function DocumentCreditsApplied({ doc }: DocumentCreditsAppliedProps) {
  const navigate = useNavigate()
  const canSeeType = useCanSeeDocumentType()

  // Ventas POS/COT que consumieron notas de saldo a favor.
  if (
    (doc.type !== 'POS' && doc.type !== 'COT') ||
    !doc.appliedCustomerCredits ||
    doc.appliedCustomerCredits.length === 0
  ) {
    return null
  }

  return (
    <div className="card-hard overflow-hidden">
      <div className="px-6 py-4 border-b border-ui-divide">
        <h2 className="text-base text-content">Saldo a favor aplicado</h2>
        <p className="text-[13px] text-content-muted font-accent mt-0.5">
          Notas de saldo a favor del cliente usadas en esta venta
        </p>
      </div>
      <div className="p-6 space-y-2">
        {doc.appliedCustomerCredits.map((applied) => {
          const origin = applied.customerCredit.sourceDocument
          return (
            <div
              key={applied.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ui-border bg-surface-raised px-4 py-3"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-fuchsia-100 dark:bg-fuchsia-500/20 flex items-center justify-center shrink-0">
                  <Wallet className="w-4 h-4 text-fuchsia-700 dark:text-fuchsia-400" />
                </div>
                <div>
                  <p className="text-sm text-content font-mono">
                    {formatCOP(Number(applied.amount))}
                  </p>
                  <p className="text-[13px] text-content-muted font-accent">
                    {formatBogotaDateLong(applied.appliedAt)}
                  </p>
                </div>
              </div>
              {origin && (
                <DocumentOpenButton
                  canView={canSeeType(origin.type)}
                  onOpen={() => navigate(`/documents/${origin.id}`)}
                  className="flex items-center gap-1.5 text-sm"
                >
                  Origen {docNumber(origin.type, origin.number)}
                  <ArrowRight className="w-3.5 h-3.5" />
                </DocumentOpenButton>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
