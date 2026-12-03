import { cn } from '@/lib/utils'
import { formatCOP } from '@/lib/format'
import type { CustomerCreditSummary } from '@contracts/third-parties'

export function CreditCells({ credit }: { credit?: CustomerCreditSummary }) {
  if (!credit) {
    return (
      <>
        <td className="px-5 py-3.5" />
        <td className="px-5 py-3.5" />
        <td className="px-5 py-3.5" />
      </>
    )
  }
  return (
    <>
      <td className="px-5 py-3.5 text-sm text-content">
        {credit.creditLimit > 0 ? formatCOP(credit.creditLimit) : '—'}
      </td>
      <td className="px-5 py-3.5 text-sm text-content">{formatCOP(credit.usedCredit)}</td>
      <td
        className={cn(
          'px-5 py-3.5 text-sm font-bold',
          credit.availableCredit > 0 ? 'text-brand-secondary' : 'text-red-600 dark:text-red-400',
        )}
      >
        {formatCOP(credit.availableCredit)}
      </td>
    </>
  )
}
