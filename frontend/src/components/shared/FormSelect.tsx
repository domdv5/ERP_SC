import type { SelectHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

export function FormSelect({
  className,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        'input-hard w-full px-3 py-2 text-sm disabled:opacity-60 disabled:cursor-not-allowed',
        className,
      )}
      {...props}
    >
      {children}
    </select>
  )
}
