import { useNavigate } from 'react-router-dom'
import { Link2 } from 'lucide-react'
import { DetailField } from '@/components/shared'
import { docNumber } from '@/lib/format'
import type { DocumentDetail } from '../../../types'
import { DocumentOpenButton } from '../../../components/DocumentOpenButton'
import { useCanSeeDocumentType } from '../../hooks/useCanSeeDocumentType'

interface OfficialPurchasesSectionProps {
  doc: DocumentDetail
}

export function OfficialPurchasesSection({ doc }: OfficialPurchasesSectionProps) {
  const navigate = useNavigate()
  const canSeeType = useCanSeeDocumentType()
  if (!doc.officialPurchase) return null

  return (
    <DetailField
      icon={Link2}
      label="Factura de compra"
      value={
        doc.officialPurchases && doc.officialPurchases.length > 0 ? (
          <div className="flex flex-col gap-0.5">
            {doc.officialPurchases.map((cmo) => (
              <DocumentOpenButton
                key={cmo.id}
                canView={canSeeType(cmo.type)}
                onOpen={() => navigate(`/documents/${cmo.id}`)}
                className="text-sm font-mono text-left"
              >
                {docNumber(cmo.type, cmo.number)}
                <span className="font-sans text-content-muted">
                  {' · '}
                  {cmo.status === 'confirmed' ? 'confirmada' : 'borrador'}
                </span>
              </DocumentOpenButton>
            ))}
          </div>
        ) : (
          doc.status === 'confirmed' && (
            <p className="text-sm text-content-muted">Sin factura de compra registrada</p>
          )
        )
      }
    />
  )
}
