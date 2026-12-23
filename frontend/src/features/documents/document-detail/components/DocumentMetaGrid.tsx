import { getReservationState } from '../document-detail.rules'
import type { ComponentType } from 'react'
import { User, Calendar, Clock } from 'lucide-react'
import { DetailField } from '@/components/shared'
import type { DocumentDetail } from '../../types'
import { formatDateOnlyLong } from '@/lib/format'
import { DOCUMENT_DETAIL_BY_TYPE, type DocumentMetaSection } from '../document-detail.constants'
import { BrandSection } from './meta-sections/BrandSection'
import { OfficialPurchasesSection } from './meta-sections/OfficialPurchasesSection'
import { PaymentsSection } from './meta-sections/PaymentsSection'
import { ReceiverSection } from './meta-sections/ReceiverSection'
import { RefundMethodSection } from './meta-sections/RefundMethodSection'
import { SellerSection } from './meta-sections/SellerSection'
import { SourcePurchaseSection } from './meta-sections/SourcePurchaseSection'
import { SupplierInvoiceSection } from './meta-sections/SupplierInvoiceSection'
import { TransferWarehousesSection } from './meta-sections/TransferWarehousesSection'
import { WarehouseSection } from './meta-sections/WarehouseSection'

interface DocumentMetaGridProps {
  doc: DocumentDetail
}

const META_SECTION_COMPONENTS: Record<
  DocumentMetaSection,
  ComponentType<{ doc: DocumentDetail }>
> = {
  brand: BrandSection,
  supplierInvoice: SupplierInvoiceSection,
  sourcePurchase: SourcePurchaseSection,
  officialPurchases: OfficialPurchasesSection,
  refundMethod: RefundMethodSection,
  payments: PaymentsSection,
  seller: SellerSection,
  receiver: ReceiverSection,
  transferWarehouses: TransferWarehousesSection,
  warehouse: WarehouseSection,
}

export function DocumentMetaGrid({ doc }: DocumentMetaGridProps) {
  const { ageLabel } = getReservationState(doc)
  const config = DOCUMENT_DETAIL_BY_TYPE[doc.type]

  return (
    <>
      {/* Meta grid */}
      <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5 border-t border-ui-divide pt-5">
        <DetailField icon={Calendar} label="Fecha" value={formatDateOnlyLong(doc.date)} />

        {/* Antigüedad — solo mientras la PV sigue abierta (confirmada, sin conversión) */}
        {ageLabel && <DetailField icon={Clock} label="Antigüedad" value={ageLabel} />}

        {doc.thirdParty && (
          <DetailField icon={User} label={config.partyLabel} value={doc.thirdParty.name}>
            {doc.customerBranch && (
              <p className="text-xs text-content-muted mt-0.5">
                Sucursal: {doc.customerBranch.name}
                {doc.customerBranch.address ? ` · ${doc.customerBranch.address}` : ''}
              </p>
            )}
          </DetailField>
        )}

        {config.metaSections.map((section) => {
          const Section = META_SECTION_COMPONENTS[section]
          return <Section key={section} doc={doc} />
        })}
      </div>

      {/* Notes */}
      {doc.notes && (
        <div className="mt-4 px-4 py-3 rounded-xl bg-surface-raised border border-ui-border">
          <p className="text-sm text-content-muted font-accent mb-1">Notas</p>
          <p className="text-sm text-content-secondary">{doc.notes}</p>
        </div>
      )}
    </>
  )
}
