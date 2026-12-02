import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

type DetailFieldTone = 'default' | 'warning' | 'success'

interface DetailFieldProps {
  icon: LucideIcon
  label: ReactNode
  value: ReactNode
  tone?: DetailFieldTone
  mono?: boolean
  money?: boolean
  children?: ReactNode
  className?: string
}

const ICON_TONE_CLASS: Record<DetailFieldTone, string> = {
  default: 'text-content-muted',
  warning: 'text-amber-700 dark:text-amber-400',
  success: 'text-brand-secondary',
}

const VALUE_TONE_CLASS: Record<DetailFieldTone, string> = {
  default: 'text-content',
  warning: 'text-amber-700 dark:text-amber-400',
  success: 'text-brand-secondary',
}

export function DetailField({
  icon: Icon,
  label,
  value,
  tone = 'default',
  mono,
  money,
  children,
  className,
}: DetailFieldProps) {
  return (
    <div className={cn('flex items-start gap-3', className)}>
      <div className="w-9 h-9 rounded-lg bg-surface-raised flex items-center justify-center shrink-0">
        <Icon className={cn('w-5 h-5', ICON_TONE_CLASS[tone])} />
      </div>
      <div className="min-w-0">
        <p className="text-sm text-content-muted font-accent">{label}</p>
        <div
          className={cn(
            'text-base',
            VALUE_TONE_CLASS[tone],
            mono && 'font-mono',
            money && 'font-semibold',
          )}
        >
          {value}
        </div>
        {children}
      </div>
    </div>
  )
}
