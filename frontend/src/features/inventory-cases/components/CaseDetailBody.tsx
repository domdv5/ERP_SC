import { useState } from 'react'
import { usePermission } from '@/hooks/usePermission'
import { formatDaysSince } from '@/lib/utils'
import type { InventoryCaseDetail } from '../types'
import { formatDateTime, formatSignedQuantity } from '../inventory-cases.utils'
import { CaseMovementsTable } from './CaseMovementsTable'
import { CaseStatusPill } from './CaseStatusPill'
import { ClosedCaseSummary } from './ClosedCaseSummary'
import { DocumentLink } from './DocumentLink'
import { Fact } from './Fact'
import { CloseCasePanel } from '../form/CloseCasePanel'

// undefined = el usuario aún no eligió y rige la sugerencia; null = eligió "sin documento".
export function CaseDetailBody({ inventoryCase }: { inventoryCase: InventoryCaseDetail }) {
  const canClose = usePermission('inventory_case.close')
  const [chosenOriginId, setChosenOriginId] = useState<string | null | undefined>(undefined)

  const isOpen = inventoryCase.status === 'open'
  const originId =
    chosenOriginId === undefined
      ? isOpen
        ? inventoryCase.suggestedOriginDocumentId
        : (inventoryCase.originDocument?.id ?? null)
      : chosenOriginId
  const originDocument =
    inventoryCase.movements.find((movement) => movement.document?.id === originId)?.document ?? null
  const canChooseOrigin = isOpen && canClose

  const { product, warehouse, adjustedBy, adjustmentDocument, notes } = inventoryCase

  return (
    <>
      <section className="card-hard p-4 sm:p-5 space-y-4" aria-labelledby="case-title">
        <div className="flex flex-wrap items-start gap-x-8 gap-y-4">
          <div className="flex-1 min-w-[260px] space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <CaseStatusPill status={inventoryCase.status} />
              <span className="font-mono text-xs text-content-muted">{inventoryCase.number}</span>
              {isOpen && (
                <span className="text-xs text-content-muted font-accent">
                  {formatDaysSince(inventoryCase.daysOpen)}
                </span>
              )}
            </div>
            <h1 id="case-title" className="text-2xl text-content">
              {product.code} {product.description}
            </h1>
            <p className="text-sm text-content-muted font-accent">{product.brandName}</p>
          </div>

          <Fact label="Bodega">{warehouse.name}</Fact>
          <Fact label="Ajuste">
            <span className="font-display font-black text-2xl">
              {formatSignedQuantity(inventoryCase.quantity)}
            </span>
            <span className="block text-xs text-content-muted font-normal">
              Stock {inventoryCase.stockBefore} → {inventoryCase.stockAfter}
            </span>
          </Fact>
          <Fact label="Documento">
            <DocumentLink document={adjustmentDocument} />
            <span className="block text-xs text-content-muted font-normal">Motivo: negativo</span>
          </Fact>
          <Fact label="Ajustó">
            {adjustedBy.name}
            <span className="block text-xs text-content-muted font-normal">
              {formatDateTime(inventoryCase.createdAt)}
            </span>
          </Fact>
        </div>

        {notes && (
          <p className="border-t-2 border-ui-border pt-3 text-sm text-content-secondary">
            <b className="text-content">Notas de la EAI</b>{' '}
            <span className="text-content-muted">
              (escritas por {adjustedBy.name} al hacer el ajuste):
            </span>{' '}
            <span className="whitespace-pre-wrap">«{notes}»</span>
          </p>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px] items-start">
        <section className="card-hard overflow-hidden" aria-labelledby="timeline-title">
          <div className="px-5 py-4 border-b-2 border-ui-border-medium">
            <h2 id="timeline-title" className="text-lg text-content">
              Lo que pasó antes del ajuste
            </h2>
            <p className="text-xs text-content-muted font-accent mt-0.5">
              Movimientos de {product.code} en {warehouse.name} · del más antiguo al más reciente
            </p>
          </div>
          <CaseMovementsTable
            movements={inventoryCase.movements}
            adjustmentDocumentId={adjustmentDocument.id}
            suggestedOriginDocumentId={inventoryCase.suggestedOriginDocumentId}
            selectedOriginId={originId}
            onSelectOrigin={canChooseOrigin ? setChosenOriginId : undefined}
          />
        </section>

        <aside aria-label="Acciones del caso">
          {!isOpen && <ClosedCaseSummary inventoryCase={inventoryCase} />}
          {isOpen && canClose && (
            <CloseCasePanel
              caseId={inventoryCase.id}
              originDocument={originDocument}
              onClearOrigin={() => setChosenOriginId(null)}
            />
          )}
          {isOpen && !canClose && (
            <p className="card-hard p-4 sm:p-5 text-sm text-content-muted">
              Este caso está abierto. Solo quien tiene permiso para cerrar casos puede resolverlo.
            </p>
          )}
        </aside>
      </div>
    </>
  )
}
