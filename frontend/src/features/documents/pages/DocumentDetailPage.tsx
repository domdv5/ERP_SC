import { BackLink } from '@/components/shared'
import { useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { getMissingStock } from '../api'
import { canCheckMissingStock } from '@/lib/document-permissions'
import { useAuthStore } from '@/stores/auth.store'
import { isOfficialType } from '../document-detail/document-detail.rules'
import { useDocumentActions } from '../document-detail/hooks/useDocumentActions'
import { useDocumentDetail } from '../document-detail/hooks/useDocumentDetail'
import { DocumentDetailSkeleton } from '../document-detail/components/DocumentDetailSkeleton'
import { DocumentDetailError } from '../document-detail/components/DocumentDetailError'
import { DocumentDetailHeader } from '../document-detail/components/DocumentDetailHeader'
import { DocumentMetaGrid } from '../document-detail/components/DocumentMetaGrid'
import { ElectronicInvoicePanel } from '../document-detail/components/ElectronicInvoicePanel'
import { DocumentItemsTable } from '../document-detail/components/DocumentItemsTable'
import { DocumentCreditsGenerated } from '../document-detail/components/DocumentCreditsGenerated'
import { DocumentCreditsApplied } from '../document-detail/components/DocumentCreditsApplied'
import { DocumentDetailDialogs } from '../document-detail/components/DocumentDetailDialogs'

export default function DocumentDetailPage() {
  const { id } = useParams<{ id: string }>()
  const userPermissions = useAuthStore((state) => state.user?.permissions)

  const { documentQuery, isWaitingInvoice, restartInvoiceWait } = useDocumentDetail(id)
  const { data: doc, isLoading, isError, refetch } = documentQuery

  // Sin staleTime: el stock cambia por fuera del documento (ajustes, otras ventas); si falla no se muestra el chip
  const { data: missingStock = [] } = useQuery({
    queryKey: ['document', id, 'missing-stock'],
    queryFn: () => getMissingStock(id!),
    enabled: Boolean(id && doc && canCheckMissingStock(doc, userPermissions ?? [])),
  })

  const actions = useDocumentActions({
    id,
    sourceDocumentId: doc?.sourceDocument?.id,
    isOfficialType: doc ? isOfficialType(doc.type) : false,
  })

  if (isLoading) return <DocumentDetailSkeleton />
  // Si falla una consulta automática se deja la venta en pantalla: la siguiente la actualiza
  if (!doc || (isError && !isWaitingInvoice))
    return <DocumentDetailError onRetry={() => refetch()} />

  return (
    <div className="space-y-6 pb-10">
      {/* Back */}
      <BackLink to="/documents" />

      <DocumentDetailHeader doc={doc} missingStockCount={missingStock.length} actions={actions}>
        <DocumentMetaGrid doc={doc} />
        {doc.electronicInvoice && (
          <ElectronicInvoicePanel
            documentId={doc.id}
            invoice={doc.electronicInvoice}
            onRetried={restartInvoiceWait}
          />
        )}
      </DocumentDetailHeader>

      <DocumentItemsTable doc={doc} missingStock={missingStock} />
      <DocumentCreditsGenerated doc={doc} />
      <DocumentCreditsApplied doc={doc} />

      <DocumentDetailDialogs doc={doc} missingStock={missingStock} actions={actions} />
    </div>
  )
}
