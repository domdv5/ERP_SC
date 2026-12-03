import { UserCog } from 'lucide-react'
import { DetailField } from '@/components/shared'
import type { DocumentDetail } from '../../../types'

interface SellerSectionProps {
  doc: DocumentDetail
}

export function SellerSection({ doc }: SellerSectionProps) {
  if (!doc.seller) return null

  return <DetailField icon={UserCog} label="Vendedora" value={doc.seller.name} />
}
