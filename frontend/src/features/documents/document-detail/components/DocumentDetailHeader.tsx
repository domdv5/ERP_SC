import type { ReactNode } from 'react'
import { XCircle, AlertTriangle } from 'lucide-react'
import type { DocumentDetail } from '../../types'
import { cn } from '@/lib/utils'
import { formatBogotaDateLong } from '@/lib/format'
import { DOC_TYPE_ACCENT, DOCUMENT_VOID_REASON_LABELS } from '../../documents.constants'
import { DOC_TYPE_BADGE, DOC_STATUS_BADGE } from '@/lib/document-badges'
import { getDocumentLabel, isDraftWithoutNumber } from '../../documents.rules'
import { isOfficialType, getReservationState } from '../document-detail.rules'
import type { DocumentActions } from '../hooks/useDocumentActions'
import { DocumentActionButtons } from './DocumentActionButtons'

interface DocumentDetailHeaderProps {
  doc: DocumentDetail
  missingStockCount: number
  actions: DocumentActions
  children: ReactNode
}

export function DocumentDetailHeader({
  doc,
  missingStockCount,
  actions,
  children,
}: DocumentDetailHeaderProps) {
  const docLabel = getDocumentLabel(doc)
  const typeInfo = DOC_TYPE_BADGE[doc.type]
  const accentInfo = DOC_TYPE_ACCENT[doc.type]
  const statusInfo = DOC_STATUS_BADGE[doc.status]
  const isDraft = doc.status === 'draft'
  const isVoided = doc.status === 'voided'
  const voidReasonText =
    doc.voidReason === 'otro'
      ? doc.voidReasonOther
      : doc.voidReason && DOCUMENT_VOID_REASON_LABELS[doc.voidReason]
  const { conversionBadge } = getReservationState(doc)

  return (
    <>
      {/* Voided banner */}
      {isVoided && (
        <div className="flex items-center gap-3 px-5 py-4 rounded-2xl bg-red-500/10 border-2 border-red-500/40">
          <XCircle className="w-5 h-5 text-red-500 shrink-0" />
          <p className="text-sm text-red-600 dark:text-red-400 font-medium">
            {isOfficialType(doc.type)
              ? 'Esta operación fue anulada. Ya no cuenta en el libro de facturas.'
              : 'Esta operación fue anulada. Los movimientos de inventario fueron revertidos.'}
          </p>
        </div>
      )}

      {/* Header card — borde de acento izquierdo + ícono por tipo (misma paleta que DOC_TYPE_BADGE) */}
      <div className={cn('card-hard p-6 border-l-[6px]', accentInfo.border)}>
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex items-start gap-4">
            <div
              className={cn(
                'w-12 h-12 rounded-xl flex items-center justify-center shrink-0',
                accentInfo.iconBg,
              )}
            >
              <accentInfo.icon className={cn('w-6 h-6', accentInfo.iconText)} />
            </div>
            <div>
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="text-2xl text-content font-mono">{docLabel}</h1>
                <span className={cn('pill-stamp', typeInfo.className)}>{typeInfo.label}</span>
                {/* El título ya dice "Borrador" */}
                {!isDraftWithoutNumber(doc) && (
                  <span className={cn('pill-stamp', statusInfo.className)}>{statusInfo.label}</span>
                )}
                {missingStockCount > 0 && (
                  <button
                    type="button"
                    onClick={() => actions.setMissingStockOpen(true)}
                    className="pill-stamp bg-red-500/10 text-red-500 hover:bg-red-500/20 transition-colors"
                  >
                    <AlertTriangle className="w-3 h-3" />
                    {missingStockCount} sin stock
                  </button>
                )}
                {doc.type === 'CM' && doc.officialPurchase && (
                  <span className="pill-stamp bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-400">
                    Con factura
                  </span>
                )}
                {conversionBadge && (
                  <span className={cn('pill-stamp', conversionBadge.className)}>
                    {conversionBadge.label}
                  </span>
                )}
              </div>
              <p className="text-content-muted text-base mt-1 font-accent">
                Creado por {doc.user.name}
              </p>
              {!isDraft && doc.confirmedBy && (
                <p className="text-content-muted text-sm font-accent">
                  Confirmado por {doc.confirmedBy.name}
                </p>
              )}
              {doc.status === 'voided' && doc.voidedBy && (
                <p className="text-content-muted text-sm font-accent">
                  Anulado por {doc.voidedBy.name}
                  {voidReasonText && <> — Motivo: {voidReasonText}</>}
                </p>
              )}
              {doc.updatedBy && (
                <p className="text-content-muted text-sm font-accent">
                  Editado por {doc.updatedBy.name}
                </p>
              )}
              {doc.convertedBy && (
                <p className="text-content-muted text-sm font-accent">
                  Convertido por {doc.convertedBy.name}
                  {doc.convertedAt && ` el ${formatBogotaDateLong(doc.convertedAt)}`}
                </p>
              )}
            </div>
          </div>

          <DocumentActionButtons doc={doc} actions={actions} />
        </div>

        {children}
      </div>
    </>
  )
}
