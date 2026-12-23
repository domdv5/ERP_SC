import { Tag } from 'lucide-react'
import { DetailField } from '@/components/shared'
import type { DocumentDetail } from '../../../types'

interface BrandSectionProps {
  doc: DocumentDetail
}

export function BrandSection({ doc }: BrandSectionProps) {
  return <DetailField icon={Tag} label="Marca" value={doc.brand?.name ?? '—'} />
}
