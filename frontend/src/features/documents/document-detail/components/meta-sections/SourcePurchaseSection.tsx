import { useNavigate } from 'react-router-dom'
import { Link2 } from 'lucide-react'
import { DetailField } from '@/components/shared'
import { docNumber } from '@/lib/format'
import type { DocumentDetail } from '../../../types'
import { DocumentOpenButton } from '../../../components/DocumentOpenButton'
import { useCanSeeDocumentType } from '../../hooks/useCanSeeDocumentType'

interface SourcePurchaseSectionProps {
  doc: DocumentDetail
}

export function SourcePurchaseSection({ doc }: SourcePurchaseSectionProps) {
  const navigate = useNavigate()
  const canSeeType = useCanSeeDocumentType()
  const sourceDocument = doc.sourceDocument
  if (!sourceDocument) return null

  return (
    <DetailField
      icon={Link2}
      label="Compra de origen"
      value={
        <DocumentOpenButton
          canView={canSeeType(sourceDocument.type)}
          onOpen={() => navigate(`/documents/${sourceDocument.id}`)}
          className="text-sm font-mono"
        >
          {docNumber(sourceDocument.type, sourceDocument.number)}
        </DocumentOpenButton>
      }
    />
  )
}
