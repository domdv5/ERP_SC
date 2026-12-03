import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

// Enlace a otro documento; sin permiso para ver ese tipo se muestra como texto plano.
export function DocumentOpenButton({
  canView,
  onOpen,
  className,
  children,
}: {
  canView: boolean
  onOpen: () => void
  className?: string
  children: ReactNode
}) {
  if (!canView) return <span className={className}>{children}</span>
  return (
    <button type="button" onClick={onOpen} className={cn('link-plain', className)}>
      {children}
    </button>
  )
}
