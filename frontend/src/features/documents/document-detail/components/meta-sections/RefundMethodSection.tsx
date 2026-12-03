import { RotateCcw } from 'lucide-react'
import { DetailField } from '@/components/shared'
import type { DocumentDetail } from '../../../types'
import { creditUsableInLabelFor, refundMethodLabelFor } from '../../../documents.utils'

interface RefundMethodSectionProps {
  doc: DocumentDetail
}

export function RefundMethodSection({ doc }: RefundMethodSectionProps) {
  if (!doc.refundMethod) return null

  return (
    <DetailField
      icon={RotateCcw}
      label="Modalidad de devolución"
      value={
        <>
          {refundMethodLabelFor(doc.refundMethod)}
          {doc.creditUsableIn && ` · ${creditUsableInLabelFor(doc.creditUsableIn)}`}
        </>
      }
    />
  )
}
