import { Wallet } from 'lucide-react'
import { DetailField } from '@/components/shared'
import { formatCOP } from '@/lib/format'
import type { DocumentDetail } from '../../../types'
import { paymentMethodLabelFor } from '../../../documents.utils'

interface PaymentsSectionProps {
  doc: DocumentDetail
}

export function PaymentsSection({ doc }: PaymentsSectionProps) {
  if (!doc.payments || doc.payments.length === 0) return null

  return (
    <DetailField
      icon={Wallet}
      label={doc.payments.length === 1 ? 'Forma de pago' : 'Formas de pago'}
      value={doc.payments.map((payment) => (
        <p key={payment.method}>
          {paymentMethodLabelFor(payment.method)}{' '}
          <span className="font-mono text-content-muted">{formatCOP(Number(payment.amount))}</span>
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
  )
}
