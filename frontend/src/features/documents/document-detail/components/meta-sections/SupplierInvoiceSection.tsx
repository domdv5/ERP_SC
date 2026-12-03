import { Receipt } from 'lucide-react'
import { DetailField } from '@/components/shared'
import type { DocumentDetail } from '../../../types'

interface SupplierInvoiceSectionProps {
  doc: DocumentDetail
}

export function SupplierInvoiceSection({ doc }: SupplierInvoiceSectionProps) {
  if (!doc.supplierInvoiceNumber) return null

  return (
    <DetailField
      icon={Receipt}
      label="Factura del proveedor"
      value={doc.supplierInvoiceNumber}
      mono
    />
  )
}
