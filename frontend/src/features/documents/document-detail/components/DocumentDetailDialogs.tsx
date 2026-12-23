import { CheckCircle2, Trash2 } from 'lucide-react'
import { ConfirmDialog } from '@/components/shared'
import type { DocumentDetail, MissingStockItem } from '../../types'
import { VoidDocumentDialog } from '../../components/VoidDocumentDialog'
import { MissingStockDialog } from '../../components/MissingStockDialog'
import { ReleaseItemsDialog } from '../../form/ReleaseItemsDialog'
import { docNumber } from '@/lib/format'
import { INVOICE_WARNING } from '../../documents.constants'
import { isDraftWithoutNumber } from '../../documents.rules'
import { isOfficialType, isReservationType } from '../document-detail.rules'
import type { DocumentActions } from '../hooks/useDocumentActions'

interface DocumentDetailDialogsProps {
  doc: DocumentDetail
  missingStock: MissingStockItem[]
  actions: DocumentActions
}

export function DocumentDetailDialogs({ doc, missingStock, actions }: DocumentDetailDialogsProps) {
  const isWithoutNumber = isDraftWithoutNumber(doc)
  const docRef = isWithoutNumber ? 'este borrador' : docNumber(doc.type, doc.number)

  return (
    <>
      {/* Confirm document */}
      <ConfirmDialog
        open={actions.confirmOpen}
        title="Confirmar operación"
        description={`Al confirmar ${docRef}, ${isOfficialType(doc.type) ? 'quedará registrada en el libro de facturas; no se mueve inventario ni cuentas.' : 'se ejecutarán los movimientos de inventario correspondientes.'} ${doc.type === 'POSO' ? INVOICE_WARNING : 'Esta acción no se puede deshacer directamente (solo anulando la operación después).'}`}
        confirmLabel="Confirmar operación"
        confirmClass="btn-primary"
        isPending={actions.isConfirming}
        onConfirm={actions.confirmCurrentDocument}
        onCancel={() => actions.setConfirmOpen(false)}
        icon={
          <div className="shrink-0 mt-0.5">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center selected-ink shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
        }
      />

      {/* Void document */}
      <VoidDocumentDialog
        open={actions.voidOpen}
        type={doc.type}
        description={
          isOfficialType(doc.type)
            ? `Al anular ${docRef}, dejará de contar en el libro de facturas. Esta acción no se puede deshacer.`
            : `Al anular ${docRef}, todos los movimientos de inventario generados por esta operación serán revertidos. Esta acción afecta el stock y no se puede deshacer.`
        }
        isPending={actions.isVoiding}
        onConfirm={actions.voidCurrentDocument}
        onCancel={() => actions.setVoidOpen(false)}
      />

      {/* Delete document */}
      <ConfirmDialog
        open={actions.deleteOpen}
        title="Eliminar operación"
        description={`¿Estás seguro de eliminar ${isWithoutNumber ? docRef : `el borrador ${docRef}`}? Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar borrador"
        confirmClass="btn-danger"
        isPending={actions.isDeleting}
        onConfirm={actions.deleteCurrentDocument}
        onCancel={() => actions.setDeleteOpen(false)}
        icon={
          <div className="shrink-0 mt-0.5">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-red-500/15 shrink-0">
              <Trash2 className="w-5 h-5 text-red-500" />
            </div>
          </div>
        }
      />

      {/* Release reserved items — preventas (PV) y remisiones (REM) confirmadas */}
      {isReservationType(doc.type) && (
        <ReleaseItemsDialog
          open={actions.releaseOpen}
          doc={doc}
          onClose={() => actions.setReleaseOpen(false)}
        />
      )}

      {actions.missingStockOpen && missingStock.length > 0 && (
        <MissingStockDialog
          missingStock={missingStock}
          onClose={() => actions.setMissingStockOpen(false)}
          subtitle="Pide el ajuste de inventario o ajusta las cantidades antes de confirmar"
          closeLabel="Entendido"
        />
      )}
    </>
  )
}
