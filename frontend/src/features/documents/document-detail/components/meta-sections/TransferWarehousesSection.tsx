import { Warehouse, ArrowRight } from 'lucide-react'
import { DetailField } from '@/components/shared'
import type { DocumentDetail } from '../../../types'

interface TransferWarehousesSectionProps {
  doc: DocumentDetail
}

export function TransferWarehousesSection({ doc }: TransferWarehousesSectionProps) {
  return (
    <>
      <DetailField icon={Warehouse} label="Origen" value={doc.warehouse?.name ?? '—'} />
      <DetailField icon={ArrowRight} label="Destino" value={doc.destWarehouse?.name ?? '—'}>
        {doc.destBin && (
          <p className="text-sm text-content-secondary">
            {doc.destBin.zone.name} · Bulto {doc.destBin.code}
          </p>
        )}
      </DetailField>
    </>
  )
}
