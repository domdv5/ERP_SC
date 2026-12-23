import { useNavigate } from 'react-router-dom'
import {
  CheckCircle2,
  Copy,
  Pencil,
  Trash2,
  XCircle,
  Loader2,
  Unlock,
  ShoppingCart,
  Printer,
} from 'lucide-react'
import type { DocumentDetail } from '../../types'
import { usePermission } from '@/hooks/usePermission'
import { docNumber } from '@/lib/format'
import { canChangeDocument, canVoidDocument } from '@/lib/document-permissions'
import { useAuthStore } from '@/stores/auth.store'
import { PRINTABLE_TYPES } from '../../documents.constants'
import { hasPendingItems } from '../../pending-items.rules'
import { isReservationType, getReservationState } from '../document-detail.rules'
import { DOCUMENT_DETAIL_BY_TYPE } from '../document-detail.constants'
import { useCanSeeDocumentType } from '../hooks/useCanSeeDocumentType'
import type { DocumentActions } from '../hooks/useDocumentActions'

interface DocumentActionButtonsProps {
  doc: DocumentDetail
  actions: DocumentActions
}

export function DocumentActionButtons({ doc, actions }: DocumentActionButtonsProps) {
  const navigate = useNavigate()
  const canReleasePV = usePermission('document.release.PV')
  const canConvertPV = usePermission('document.convert.PV')
  const canReleaseREM = usePermission('document.release.REM')
  const canConvertREM = usePermission('document.convert.REM')
  // Duplicar crea un documento nuevo del mismo tipo: exige el permiso de crear ese tipo.
  const canCreateSameType = usePermission(`document.create.${doc.type}`)
  const userPermissions = useAuthStore((state) => state.user?.permissions)
  const canSeeType = useCanSeeDocumentType()

  const isDraft = doc.status === 'draft'
  const isConfirmed = doc.status === 'confirmed'
  const canRelease = doc.type === 'PV' ? canReleasePV : doc.type === 'REM' ? canReleaseREM : false
  const canConvert = doc.type === 'PV' ? canConvertPV : doc.type === 'REM' ? canConvertREM : false
  const { activeDerivedSale } = getReservationState(doc)
  const config = DOCUMENT_DETAIL_BY_TYPE[doc.type]
  const isAcceptedByDian = doc.electronicInvoice?.state === 'accepted'
  const canVoid =
    isConfirmed &&
    !activeDerivedSale &&
    !isAcceptedByDian &&
    canVoidDocument(doc.type, userPermissions ?? [])

  return (
    <div className="flex items-center gap-2 shrink-0">
      {isDraft && canChangeDocument(doc.type, userPermissions ?? []) && (
        <>
          <button
            onClick={() =>
              navigate(
                config.editsInCheckout
                  ? `/documents/pos/new?draft=${doc.id}`
                  : `/documents/${doc.id}/edit`,
              )
            }
            className="btn-secondary flex items-center gap-2 px-3 py-2 text-sm"
          >
            <Pencil className="w-4 h-4" />
            Editar
          </button>
          <button
            onClick={() => actions.setDeleteOpen(true)}
            className="btn-secondary flex items-center gap-2 px-3 py-2 text-sm text-red-600 dark:text-red-400"
          >
            <Trash2 className="w-4 h-4" />
            Eliminar
          </button>
          <button
            onClick={() => actions.setConfirmOpen(true)}
            className="btn-primary flex items-center gap-2 px-4 py-2 text-sm"
          >
            <CheckCircle2 className="w-4 h-4" />
            Confirmar
          </button>
        </>
      )}
      {config.canDuplicate && canCreateSameType && (
        <button
          onClick={() => actions.duplicateCurrentDocument()}
          disabled={actions.isDuplicating}
          className="btn-secondary flex items-center gap-2 px-3 py-2 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {actions.isDuplicating ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Copy className="w-4 h-4" />
          )}
          Duplicar
        </button>
      )}
      {isConfirmed && isReservationType(doc.type) && canRelease && (
        <button
          onClick={() => actions.setReleaseOpen(true)}
          className="btn-secondary flex items-center gap-2 px-3 py-2 text-sm"
        >
          <Unlock className="w-4 h-4" />
          Liberar Stock
        </button>
      )}
      {isConfirmed && isReservationType(doc.type) && canConvert && !activeDerivedSale && (
        // La conversión real ocurre en el checkout, precargado con este documento; se deshabilita sin cantidad pendiente.
        <button
          type="button"
          onClick={() =>
            navigate(`/documents/pos/new?${doc.type === 'REM' ? 'fromREM' : 'fromPV'}=${doc.id}`)
          }
          disabled={!hasPendingItems(doc)}
          title={
            hasPendingItems(doc)
              ? undefined
              : 'Este documento ya no tiene cantidad pendiente por convertir'
          }
          className="btn-secondary flex items-center gap-2 px-3 py-2 text-sm disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent"
        >
          <ShoppingCart className="w-4 h-4" />
          Convertir a venta
        </button>
      )}
      {isReservationType(doc.type) &&
        activeDerivedSale &&
        // Ya hay una venta derivada vigente (borrador o confirmada): en vez de anular o
        // convertir, se ofrece ir directo a esa venta. El backend igual lo rechaza si se intenta.
        (canSeeType(activeDerivedSale.type) ? (
          <button
            type="button"
            onClick={() => navigate(`/documents/${activeDerivedSale.id}`)}
            className="btn-secondary flex items-center gap-2 px-3 py-2 text-sm"
          >
            <ShoppingCart className="w-4 h-4" />
            Ver venta {docNumber(activeDerivedSale.type, activeDerivedSale.number)}
          </button>
        ) : (
          <span className="flex items-center gap-2 px-3 py-2 text-sm text-content-muted">
            <ShoppingCart className="w-4 h-4" />
            Venta {docNumber(activeDerivedSale.type, activeDerivedSale.number)}
          </span>
        ))}
      {isConfirmed && PRINTABLE_TYPES.has(doc.type) && (
        <button
          onClick={() => actions.printCurrentDocument()}
          disabled={actions.isPrinting}
          className="btn-secondary flex items-center gap-2 px-3 py-2 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {actions.isPrinting ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Printer className="w-4 h-4" />
          )}
          Imprimir
        </button>
      )}
      {canVoid && (
        <button
          onClick={() => actions.setVoidOpen(true)}
          className="btn-secondary flex items-center gap-2 px-3 py-2 text-sm text-red-600 dark:text-red-400"
        >
          <XCircle className="w-4 h-4" />
          Anular
        </button>
      )}
    </div>
  )
}
