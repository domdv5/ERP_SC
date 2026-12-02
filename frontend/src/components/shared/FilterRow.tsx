import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface FilterRowProps {
  children: ReactNode
  className?: string
}

export function FilterRow({ children, className }: FilterRowProps) {
  return (
    <div className={cn('px-5 pb-4 flex flex-wrap items-center gap-3', className)}>{children}</div>
  )
}
