import { type InputHTMLAttributes, type ReactNode } from 'react'
import { Controller } from 'react-hook-form'
import { X, Eye, EyeOff } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { getFirstErrorMessage } from '@/lib/form-errors'
import { PasswordRuleHint } from '@/components/shared'
import { getRoleLabel } from '../users.utils'
import type { AppUser } from '../types'
import type { UserFormValues } from './user-form.schema'
import { useUserForm } from './useUserForm'

interface UserFormProps {
  open: boolean
  onClose: () => void
  onSubmit: (data: UserFormValues) => void
  isPending: boolean
  defaultValues?: AppUser
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-medium text-content-secondary mb-1">{label}</label>
      {children}
    </div>
  )
}

function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        'input-hard w-full px-3 py-2 text-sm placeholder:text-content-faint',
        className,
      )}
      {...props}
    />
  )
}

export function UserForm({ open, onClose, onSubmit, isPending, defaultValues }: UserFormProps) {
  const {
    isEdit,
    showPassword,
    setShowPassword,
    showConfirmPassword,
    setShowConfirmPassword,
    roles,
    loadingRoles,
    register,
    handleSubmit,
    control,
    passwordValue,
    handleFormSubmit,
  } = useUserForm({ open, onSubmit, defaultValues })

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />

      <div className="relative bg-surface rounded-2xl border-2 border-ui-border-medium shadow-2xl w-full max-w-md overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-ui-border gradient-dark">
          <div>
            <h2 className="text-white font-semibold">
              {isEdit ? 'Editar usuario' : 'Nuevo usuario'}
            </h2>
            <p className="text-white/50 text-xs mt-0.5 font-accent">
              {isEdit
                ? 'Modifica la información del usuario'
                : 'Completa la información del usuario'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-white/50 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body + Footer */}
        <form
          onSubmit={handleSubmit(handleFormSubmit, (formErrors) =>
            toast.error(getFirstErrorMessage(formErrors)),
          )}
          noValidate
          className="flex flex-col"
        >
          <div className="px-6 py-5 space-y-4 max-h-[70vh] overflow-y-auto">
            <Field label="Nombre completo">
              <Input
                {...register('name')}
                placeholder="Ej: Juan García"
                autoComplete="off"
                autoFocus
              />
            </Field>

            <Field label="Nombre de usuario">
              <Input {...register('username')} placeholder="Ej: jgarcia" autoComplete="off" />
            </Field>

            <Field label={isEdit ? 'Nueva contraseña (opcional)' : 'Contraseña'}>
              <div className="relative">
                <Input
                  {...register('password')}
                  type={showPassword ? 'text' : 'password'}
                  placeholder={isEdit ? 'Dejar en blanco para no cambiar' : 'Mínimo 8 caracteres'}
                  autoComplete="new-password"
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-content-faint hover:text-content-muted transition-colors"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {passwordValue !== '' && <PasswordRuleHint value={passwordValue} />}
            </Field>

            <Field label={isEdit ? 'Confirmar nueva contraseña' : 'Confirmar contraseña'}>
              <div className="relative">
                <Input
                  {...register('confirmPassword')}
                  type={showConfirmPassword ? 'text' : 'password'}
                  placeholder="Repite la contraseña"
                  autoComplete="new-password"
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((visible) => !visible)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-content-faint hover:text-content-muted transition-colors"
                  tabIndex={-1}
                >
                  {showConfirmPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </Field>

            {/* Roles — multi-select checkboxes */}
            <Field label="Roles">
              <div className="space-y-2 mt-1">
                {loadingRoles ? (
                  <div className="space-y-2">
                    {[1, 2, 3].map((index) => (
                      <div key={index} className="h-9 rounded-lg bg-surface-hover animate-pulse" />
                    ))}
                  </div>
                ) : (
                  <Controller
                    control={control}
                    name="roleIds"
                    render={({ field }) => (
                      <>
                        {roles.map((role) => {
                          const checked = (field.value as string[]).includes(role.id)
                          return (
                            <label
                              key={role.id}
                              className="flex items-start gap-3 p-2.5 rounded-lg border border-ui-border hover:bg-surface-raised cursor-pointer transition-colors"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => {
                                  const current = field.value as string[]
                                  field.onChange(
                                    checked
                                      ? current.filter((roleId) => roleId !== role.id)
                                      : [...current, role.id],
                                  )
                                }}
                                className="mt-0.5 w-4 h-4 rounded border-ui-border-medium accent-brand-secondary shrink-0"
                              />
                              <p className="text-sm font-medium text-content">
                                {getRoleLabel(role.name)}
                              </p>
                            </label>
                          )
                        })}
                      </>
                    )}
                  />
                )}
              </div>
            </Field>

            {isEdit && (
              <Field label="Estado">
                <label className="flex items-center gap-3 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    {...register('active')}
                    className="w-4 h-4 rounded border-ui-border-medium accent-brand-secondary"
                  />
                  <span className="text-sm text-content-secondary">Activo</span>
                </label>
              </Field>
            )}
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t-2 border-ui-border-medium flex justify-end gap-3 bg-surface-raised">
            <button type="button" onClick={onClose} className="btn-secondary px-4 py-2 text-sm">
              Cancelar
            </button>
            <button type="submit" disabled={isPending} className="btn-primary px-5 py-2 text-sm">
              {isPending ? 'Guardando...' : isEdit ? 'Guardar cambios' : 'Crear usuario'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
