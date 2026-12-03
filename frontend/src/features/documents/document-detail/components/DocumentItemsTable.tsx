import type { DocumentDetail, MissingStockItem } from '../../types'
import { cn } from '@/lib/utils'
import { formatCOP } from '@/lib/format'
import { calculateItemSubtotal, calculateItemUnitCost } from '../../documents.rules'
import { getPendingQuantity } from '../../pending-items.rules'
import {
  calculateCreditsApplied,
  calculateItemsTotal,
  calculateNetPaid,
  calculateTaxTotal,
  getFooterSkipColumns,
  getItemTableColumns,
  isOfficialType as isOfficialDocumentType,
  isReservationType as isReservationDocumentType,
} from '../document-detail.rules'

interface DocumentItemsTableProps {
  doc: DocumentDetail
  missingStock: MissingStockItem[]
}

export function DocumentItemsTable({ doc, missingStock }: DocumentItemsTableProps) {
  const missingStockByProduct = new Map(missingStock.map((item) => [item.productId, item]))
  const isOfficialType = isOfficialDocumentType(doc.type)
  const isReservationType = isReservationDocumentType(doc.type)
  const itemTax = (item: (typeof doc.documentItems)[number]) => Number(item.taxAmount ?? 0)
  const itemUnitCost = (item: (typeof doc.documentItems)[number]) =>
    calculateItemUnitCost(item, doc.type)
  const itemSubtotal = (item: (typeof doc.documentItems)[number]) =>
    calculateItemSubtotal(item, doc.type)

  const itemsTotal = calculateItemsTotal(doc.documentItems, doc.type)
  const showObservaciones = doc.type === 'T'
  const itemHeaders = getItemTableColumns(doc.type)
  const taxTotal = calculateTaxTotal(doc.type, doc.taxTotal)
  const footerSkipCols = getFooterSkipColumns(doc.type)
  const creditsApplied = calculateCreditsApplied(doc.appliedCustomerCredits)
  const netPaid = calculateNetPaid(itemsTotal, creditsApplied)

  return (
    <div className="card-hard overflow-hidden">
      <div className="px-6 py-4 border-b border-ui-divide">
        <h2 className="text-base text-content">
          Ítems
          <span className="ml-2 text-sm text-content-faint font-normal">
            ({doc.documentItems.length})
          </span>
        </h2>
      </div>

      {doc.documentItems.length === 0 ? (
        <div className="py-10 text-center">
          <p className="text-content-muted text-sm">Sin ítems</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-ui-border">
                {itemHeaders.map((header) => (
                  <th
                    key={header}
                    className="text-left text-[13px] font-semibold text-content-muted uppercase tracking-wider px-5 py-3"
                  >
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-ui-divide">
              {doc.documentItems.map((item) => {
                const missingItem = missingStockByProduct.get(item.productId)
                return (
                  <tr
                    key={item.id}
                    className={cn(
                      'hover:bg-surface-raised transition-colors',
                      missingItem && 'bg-red-500/5 shadow-[inset_3px_0_0_0] shadow-red-500',
                    )}
                  >
                    <td className="px-5 py-3.5 font-mono text-content">{item.product.code}</td>
                    <td className="px-5 py-3.5 text-content max-w-[280px]">
                      <span className="truncate block">{item.product.description}</span>
                    </td>
                    <td className="px-5 py-3.5 text-content">
                      {item.quantity.toLocaleString('es-CO')}
                      {missingItem && (
                        <span className="ml-1.5 text-red-500 font-medium">
                          disp. {missingItem.available.toLocaleString('es-CO')}
                        </span>
                      )}
                    </td>
                    {showObservaciones && (
                      <td className="px-5 py-3.5 text-content max-w-[200px]">
                        <span className="truncate block">{item.observaciones || '—'}</span>
                      </td>
                    )}
                    {isReservationType && (
                      <>
                        <td className="px-5 py-3.5 text-content">
                          {(item.releasedQuantity ?? 0).toLocaleString('es-CO')}
                        </td>
                        <td className="px-5 py-3.5 text-content">
                          {(item.convertedQuantity ?? 0).toLocaleString('es-CO')}
                        </td>
                        <td className="px-5 py-3.5 text-xs">
                          {(() => {
                            const pending = getPendingQuantity(item)
                            return (
                              <span className={pending > 0 ? 'text-content' : 'text-content-faint'}>
                                {pending.toLocaleString('es-CO')}
                              </span>
                            )
                          })()}
                        </td>
                      </>
                    )}
                    <td className="px-5 py-3.5 text-content font-semibold">
                      {itemUnitCost(item) > 0 ? formatCOP(itemUnitCost(item)) : '—'}
                    </td>
                    <td className="px-5 py-3.5 text-content font-semibold">
                      {itemSubtotal(item) > 0 ? formatCOP(itemSubtotal(item)) : '—'}
                    </td>
                    {isOfficialType && (
                      <td className="px-5 py-3.5 text-content font-semibold">
                        {itemTax(item) > 0 ? formatCOP(itemTax(item)) : '—'}
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
            <tfoot>
              {isOfficialType ? (
                <>
                  <tr className="border-t border-ui-border bg-surface-raised">
                    <td colSpan={footerSkipCols} />
                    <td className="px-5 py-2.5 text-[13px] font-semibold text-content-muted uppercase tracking-wider">
                      Subtotal
                    </td>
                    <td className="px-5 py-2.5 text-sm font-semibold text-content">
                      {formatCOP(itemsTotal)}
                    </td>
                    <td />
                  </tr>
                  <tr className="bg-surface-raised">
                    <td colSpan={footerSkipCols} />
                    <td className="px-5 py-2.5 text-[13px] font-semibold text-content-muted uppercase tracking-wider">
                      IVA (19%)
                    </td>
                    <td className="px-5 py-2.5 text-sm font-semibold text-content">
                      {formatCOP(taxTotal)}
                    </td>
                    <td />
                  </tr>
                  <tr className="border-t border-ui-border bg-surface-raised">
                    <td colSpan={footerSkipCols} />
                    <td className="px-5 py-3.5 text-[13px] font-semibold text-content uppercase tracking-wider">
                      Total
                    </td>
                    <td className="px-5 py-3.5 text-sm font-semibold text-content">
                      {formatCOP(itemsTotal + taxTotal)}
                    </td>
                    <td />
                  </tr>
                </>
              ) : creditsApplied > 0 ? (
                <>
                  <tr className="border-t border-ui-border bg-surface-raised">
                    <td colSpan={footerSkipCols} />
                    <td className="px-5 py-3 text-[13px] font-semibold text-content-muted uppercase tracking-wider">
                      Total
                    </td>
                    <td className="px-5 py-3 text-sm font-semibold text-content">
                      {formatCOP(itemsTotal)}
                    </td>
                  </tr>
                  <tr className="bg-surface-raised">
                    <td colSpan={footerSkipCols} />
                    <td className="px-5 py-2 text-[13px] font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
                      Saldo a favor aplicado
                    </td>
                    <td className="px-5 py-2 text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                      − {formatCOP(creditsApplied)}
                    </td>
                  </tr>
                  <tr className="border-t border-ui-border bg-surface-raised">
                    <td colSpan={footerSkipCols} />
                    <td className="px-5 py-3.5 text-[13px] font-semibold text-content uppercase tracking-wider">
                      Total pagado
                    </td>
                    <td className="px-5 py-3.5 text-sm font-semibold text-content">
                      {formatCOP(netPaid)}
                    </td>
                  </tr>
                </>
              ) : (
                <tr className="border-t border-ui-border bg-surface-raised">
                  <td colSpan={footerSkipCols} />
                  <td className="px-5 py-3.5 text-[13px] font-semibold text-content-muted uppercase tracking-wider">
                    Total
                  </td>
                  <td className="px-5 py-3.5 text-sm font-semibold text-content">
                    {formatCOP(itemsTotal)}
                  </td>
                </tr>
              )}
            </tfoot>
          </table>
        </div>
      )}
    </div>
  )
}
