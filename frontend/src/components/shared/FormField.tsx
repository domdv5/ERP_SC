import type { ReactNode } from 'react'
import { RequiredMark } from './RequiredMark'

interface FormFieldProps {
  label: string
  required?: boolean
  children: ReactNode
}

export function FormField({ label, required, children }: FormFieldProps) {
  return (
    <div>
      <label className="block text-sm font-medium text-content-secondary mb-1">
        {label}
        {required && <RequiredMark />}
      </label>
      {children}
    </div>
  )
}
