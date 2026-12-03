import { useNavigate } from 'react-router-dom'
import {
  User,
  Calendar,
  Warehouse,
  ArrowRight,
  UserCog,
  Clock,
  RotateCcw,
  Wallet,
  Receipt,
  Link2,
} from 'lucide-react'
import { DetailField } from '@/components/shared'
import type { DocumentDetail } from '../../types'
import { DocumentOpenButton } from '../../components/DocumentOpenButton'
import { formatCOP, docNumber, formatDateOnlyLong } from '@/lib/format'
import {
  creditUsableInLabelFor,
  paymentMethodLabelFor,
  refundMethodLabelFor,
} from '../../documents.utils'
import { isReservationType as isReservationDocumentType } from '../document-detail.rules'
import { getPresaleState } from '../document-detail.utils'
import { useCanSeeDocumentType } from '../hooks/useCanSeeDocumentType'

interface DocumentMetaGridProps {
  doc: DocumentDetail
}

export function DocumentMetaGrid({ doc }: DocumentMetaGridProps) {
  const navigate = useNavigate()
  const canSeeType = useCanSeeDocumentType()
  const isReservationType = isReservationDocumentType(doc.type)
  const { ageLabel: presaleAgeLabel } = getPresaleState(doc)

  return (
    <>
      {/* Meta grid */}
      <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5 border-t border-ui-divide pt-5">
        <DetailField icon={Calendar} label="Fecha" value={formatDateOnlyLong(doc.date)} />

        {/* Antigüedad — solo mientras la PV sigue abierta (confirmada, sin conversión) */}
        {presaleAgeLabel && <DetailField icon={Clock} label="Antigüedad" value={presaleAgeLabel} />}

        {doc.thirdParty && (
          <DetailField
            icon={User}
            label={
              doc.type === 'CM' || doc.type === 'DVC' || doc.type === 'CMO'
                ? 'Proveedor'
                : doc.type === 'PV' ||
                    doc.type === 'REM' ||
                    doc.type === 'DVV' ||
                    doc.type === 'POSO'
                  ? 'Cliente'
                  : 'Tercero'
            }
            value={doc.thirdParty.name}
          >
            {doc.customerBranch && (
              <p className="text-xs text-content-muted mt-0.5">
                Sucursal: {doc.customerBranch.name}
                {doc.customerBranch.address ? ` · ${doc.customerBranch.address}` : ''}
              </p>
            )}
          </DetailField>
        )}

        {/* Factura del proveedor — CM oficial y CMO */}
        {(doc.type === 'CM' || doc.type === 'CMO') && doc.supplierInvoiceNumber && (
          <DetailField
            icon={Receipt}
            label="Factura del proveedor"
            value={doc.supplierInvoiceNumber}
            mono
          />
        )}

        {/* Compra de origen — solo CMO enlazada a una CM */}
        {doc.type === 'CMO' && doc.sourceDocument && (
          <DetailField
            icon={Link2}
            label="Compra de origen"
            value={
              <DocumentOpenButton
                canView={canSeeType(doc.sourceDocument.type)}
                onOpen={() => navigate(`/documents/${doc.sourceDocument!.id}`)}
                className="text-sm font-mono"
              >
                {docNumber(doc.sourceDocument.type, doc.sourceDocument.number)}
              </DocumentOpenButton>
            }
          />
        )}

        {/* Compras oficiales (CMO) registradas desde esta CM con factura */}
        {doc.type === 'CM' && doc.officialPurchase && (
          <DetailField
            icon={Link2}
            label="Factura de compra"
            value={
              doc.officialPurchases && doc.officialPurchases.length > 0 ? (
                <div className="flex flex-col gap-0.5">
                  {doc.officialPurchases.map((cmo) => (
                    <DocumentOpenButton
                      key={cmo.id}
                      canView={canSeeType(cmo.type)}
                      onOpen={() => navigate(`/documents/${cmo.id}`)}
                      className="text-sm font-mono text-left"
                    >
                      {docNumber(cmo.type, cmo.number)}
                      <span className="font-sans text-content-muted">
                        {' · '}
                        {cmo.status === 'confirmed' ? 'confirmada' : 'borrador'}
                      </span>
                    </DocumentOpenButton>
                  ))}
                </div>
              ) : (
                doc.status === 'confirmed' && (
                  <p className="text-sm text-content-muted">Sin factura de compra registrada</p>
                )
              )
            }
          />
        )}

        {/* Modalidad de devolución — solo devoluciones en venta */}
        {doc.type === 'DVV' && doc.refundMethod && (
          <DetailField
            icon={RotateCcw}
            label="Modalidad de devolución"
            value={
              <>
                {refundMethodLabelFor(doc.refundMethod)}
                {doc.creditUsableIn && ` · ${creditUsableInLabelFor(doc.creditUsableIn)}`}
              </>
            }
          />
        )}

        {/* Formas de pago — ventas de contado (POS/POSO) */}
        {doc.payments && doc.payments.length > 0 && (
          <DetailField
            icon={Wallet}
            label={doc.payments.length === 1 ? 'Forma de pago' : 'Formas de pago'}
            value={doc.payments.map((payment) => (
              <p key={payment.method}>
                {paymentMethodLabelFor(payment.method)}{' '}
                <span className="font-mono text-content-muted">
                  {formatCOP(Number(payment.amount))}
                </span>
              </p>
            ))}
          >
            {doc.payments.some((payment) => payment.method === 'credito') && (
              <p className="text-xs text-content-muted font-accent mt-1">
                Pagado:{' '}
                {formatCOP(
                  doc.payments
                    .filter((payment) => payment.method !== 'credito')
                    .reduce((sum, payment) => sum + Number(payment.amount), 0),
                )}{' '}
                / A crédito:{' '}
                {formatCOP(
                  doc.payments
                    .filter((payment) => payment.method === 'credito')
                    .reduce((sum, payment) => sum + Number(payment.amount), 0),
                )}
              </p>
            )}
          </DetailField>
        )}

        {/* Seller — preventas (PV) y remisiones (REM) */}
        {(isReservationType || doc.type === 'POSO') && doc.seller && (
          <DetailField icon={UserCog} label="Vendedora" value={doc.seller.name} />
        )}

        {/* Recibido por — compras (CM) */}
        {doc.type === 'CM' && doc.receiver && (
          <DetailField icon={UserCog} label="Recibido por" value={doc.receiver.name} />
        )}

        {/* Warehouse(s) */}
        {doc.type === 'T' ? (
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
        ) : (
          (doc.warehouse || doc.destWarehouse) && (
            <DetailField
              icon={Warehouse}
              label="Bodega"
              value={doc.destWarehouse?.name ?? doc.warehouse?.name ?? '—'}
            />
          )
        )}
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
