import { Warehouse } from 'lucide-react'
import { DetailField } from '@/components/shared'
import type { DocumentDetail } from '../../../types'

interface WarehouseSectionProps {
  doc: DocumentDetail
}

export function WarehouseSection({ doc }: WarehouseSectionProps) {
  if (!doc.warehouse && !doc.destWarehouse) return null

  return (
    <DetailField
      icon={Warehouse}
      label="Bodega"
      value={doc.destWarehouse?.name ?? doc.warehouse?.name ?? '—'}
    />
  )
}
