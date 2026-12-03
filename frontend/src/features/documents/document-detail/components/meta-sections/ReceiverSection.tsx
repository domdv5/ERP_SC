import { UserCog } from 'lucide-react'
import { DetailField } from '@/components/shared'
import type { DocumentDetail } from '../../../types'

interface ReceiverSectionProps {
  doc: DocumentDetail
}

export function ReceiverSection({ doc }: ReceiverSectionProps) {
  if (!doc.receiver) return null

  return <DetailField icon={UserCog} label="Recibido por" value={doc.receiver.name} />
}
