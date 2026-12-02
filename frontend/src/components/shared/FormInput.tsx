import { forwardRef, type InputHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

export const FormInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function FormInput({ className, ...props }, ref) {
    return (
      <input
        ref={ref}
        className={cn(
          'input-hard w-full px-3 py-2 text-sm placeholder:text-content-faint',
          className,
        )}
        {...props}
      />
    )
  },
)
