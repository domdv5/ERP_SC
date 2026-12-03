import { cn } from '@/lib/utils'
import { formatDateTimeBogota } from '@/lib/format'
import type { DocumentUser } from '../types'

export const HistoryLine = ({
  label,
  user,
  at,
  labelClassName,
}: {
  label: string
  user?: DocumentUser | null
  at?: string | null
  labelClassName: string
}) =>
  user ? (
    <div className="whitespace-nowrap">
      <span className={cn('font-semibold', labelClassName)}>{label}: </span>
      <span className="text-content-secondary">
        {user.name}
        {at ? ` · ${formatDateTimeBogota(at)}` : ''}
      </span>
    </div>
  ) : null
