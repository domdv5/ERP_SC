import { ArrowLeft, ArrowRightLeft } from 'lucide-react'
import { cn } from '@/lib/utils'
import { docNumber } from '@/lib/format'
import { DOC_TYPE_ACCENT } from '../../documents.constants'
import { isDraftWithoutNumber } from '../../documents.rules'
import type { DocumentSourceRef, DocumentType } from '../../types'

interface SaleHeaderProps {
  docType: DocumentType
  isCredit: boolean
  draftId: string | null
  draftNumber: string | null
  sourceDocument: DocumentSourceRef | null
  onBack: () => void
}

export function SaleHeader({
  docType,
  isCredit,
  draftId,
  draftNumber,
  sourceDocument,
  onBack,
}: SaleHeaderProps) {
  const accent = DOC_TYPE_ACCENT[docType]
  const isWithoutNumber = isDraftWithoutNumber({ type: docType, status: 'draft' })

  return (
    <div className="flex flex-wrap items-center gap-3 sm:gap-4">
      <button
        type="button"
        onClick={onBack}
        className="p-2 rounded-xl text-content-faint hover:text-content hover:bg-surface-hover transition-colors"
      >
        <ArrowLeft className="w-5 h-5" />
      </button>
      <div
        className={cn(
          'w-12 h-12 rounded-xl flex items-center justify-center shrink-0',
          accent.iconBg,
        )}
      >
        <accent.icon className={cn('w-6 h-6', accent.iconText)} />
      </div>
      <div className="min-w-0">
        <h1 className="text-2xl text-content">Nueva venta</h1>
        <p className="text-content-muted text-sm mt-0.5 font-accent">
          {draftId && draftNumber !== null
            ? isWithoutNumber
              ? 'Borrador en curso'
              : `Borrador ${docNumber(docType, draftNumber)} en curso`
            : isCredit
              ? 'Venta a crédito'
              : 'Venta de contado'}
        </p>
      </div>
      {sourceDocument && (
        <span className="ml-auto pill-stamp bg-pink-100 text-pink-700 dark:bg-pink-500/20 dark:text-pink-400">
          <ArrowRightLeft className="w-3.5 h-3.5" />
          Convertida desde {docNumber(sourceDocument.type, sourceDocument.number)}
        </span>
      )}
    </div>
  )
}
