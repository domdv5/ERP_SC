import {
  forwardRef,
  type ReactNode,
  type InputHTMLAttributes,
  type SelectHTMLAttributes,
} from 'react'
import { Controller } from 'react-hook-form'
import { X } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { getFirstErrorMessage } from '@/lib/form-errors'
import { CatalogComboboxField, ThousandsInput } from '@/components/shared'
import type { ProductListItem } from '../types'
import type { ProductFormValues } from './product-form.schema'
import { useProductForm } from './useProductForm'

interface ProductFormProps {
  open: boolean
  onClose: () => void
  onSubmit: (data: ProductFormValues) => void
  isPending: boolean
  defaultValues?: ProductListItem
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-medium text-content-secondary mb-1">{label}</label>
      {children}
    </div>
  )
}

const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input(
  { className, ...props },
  ref,
) {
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
})

function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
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

export function ProductForm({
  open,
  onClose,
  onSubmit,
  isPending,
  defaultValues,
}: ProductFormProps) {
  const {
    isEdit,
    suffix,
    setSuffix,
    originalCodeRef,
    register,
    handleSubmit,
    control,
    brands,
    genders,
    categories,
    legacyCodeValue,
    prefix,
    newCode,
    codeChanged,
  } = useProductForm(open, defaultValues)

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />

      <div className="relative bg-surface rounded-2xl border-2 border-ui-border-medium shadow-2xl w-full max-w-xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-ui-border gradient-dark">
          <div>
            <h2 className="text-white font-semibold">
              {isEdit ? 'Editar producto' : 'Nuevo producto'}
            </h2>
            <p className="text-white/50 text-xs mt-0.5 font-accent">
              Completa la información del producto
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
          onSubmit={handleSubmit(onSubmit, (formErrors) =>
            toast.error(getFirstErrorMessage(formErrors)),
          )}
          noValidate
          className="flex flex-col flex-1 overflow-hidden"
        >
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
            <section>
              <p className="text-xs font-semibold text-content-faint uppercase tracking-wider mb-3">
                Identificación
              </p>
              <div className="space-y-4">
                {/* Código + Código legado (solo en edición) */}
                <div
                  className={cn(
                    'grid gap-4',
                    isEdit ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1',
                  )}
                >
                  <Field label="Código">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        {/* Prefijo auto-calculado */}
                        <div className="px-3 py-2 text-sm bg-surface-hover border border-ui-border rounded-lg text-content-muted font-mono min-w-[90px] text-center shrink-0">
                          {prefix || <span className="text-content-faint text-xs">—</span>}
                        </div>
                        {/* Sufijo editable */}
                        <Input
                          value={suffix}
                          onChange={(event) => setSuffix(event.target.value.replace(/\D/g, ''))}
                          placeholder={isEdit ? 'Nuevo sufijo' : '045'}
                          inputMode="numeric"
                          maxLength={4}
                          autoComplete="off"
                          className="font-mono"
                        />
                      </div>
                      {/* Preview */}
                      {isEdit && !suffix && (
                        <p className="text-xs text-content-faint font-mono">
                          Actual:{' '}
                          <span className="text-content-secondary">{originalCodeRef.current}</span>
                        </p>
                      )}
                      {prefix && suffix && (
                        <p className="text-xs font-mono text-content-faint">
                          {codeChanged && (
                            <span className="text-amber-500 dark:text-amber-400">
                              Anterior: {originalCodeRef.current} &middot;{' '}
                            </span>
                          )}
                          Final: <span className="text-content-secondary">{newCode}</span>
                        </p>
                      )}
                    </div>
                  </Field>

                  {/* Código legado — solo en edición, se calcula solo (ver useEffect de sync de `code`), no editable a mano */}
                  {isEdit && (
                    <Field label="Código legado">
                      <div className="px-3 py-2 text-sm bg-surface-hover border border-ui-border rounded-lg text-content-muted font-mono">
                        {legacyCodeValue || <span className="text-content-faint text-xs">—</span>}
                      </div>
                    </Field>
                  )}
                </div>

                <Field label="Descripción">
                  <Input
                    {...register('description')}
                    placeholder="Nombre completo del producto"
                    autoComplete="off"
                  />
                </Field>
              </div>
            </section>

            <section>
              <p className="text-xs font-semibold text-content-faint uppercase tracking-wider mb-3">
                Clasificación
                {isEdit && (
                  <span className="ml-2 normal-case font-normal text-content-faint">
                    (bloqueada en edición)
                  </span>
                )}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <CatalogComboboxField
                  control={control}
                  name="brandId"
                  label="Marca"
                  options={brands.map((brand) => ({ id: brand.id, label: brand.name }))}
                  placeholder="Buscar marca..."
                  disabled={isEdit}
                />
                <Field label="Género">
                  <Select {...register('genderId')} disabled={isEdit}>
                    <option value="">Selecciona...</option>
                    {genders.map((gender) => (
                      <option key={gender.id} value={gender.id}>
                        {gender.name}
                      </option>
                    ))}
                  </Select>
                </Field>
                <CatalogComboboxField
                  control={control}
                  name="categoryId"
                  label="Categoría"
                  options={categories.map((category) => ({
                    id: category.id,
                    label: category.name,
                  }))}
                  placeholder="Buscar categoría..."
                  disabled={isEdit}
                />
                <Field label="Unidad de medida">
                  <Select {...register('unitOfMeasure')}>
                    <option value="unidad">Unidad</option>
                    <option value="docena">Docena</option>
                  </Select>
                </Field>
              </div>
            </section>

            <section>
              <p className="text-xs font-semibold text-content-faint uppercase tracking-wider mb-3">
                Precios
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Precio de venta">
                  <Controller
                    control={control}
                    name="salePrice"
                    render={({ field }) => (
                      <ThousandsInput
                        name={field.name}
                        value={field.value}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        ref={field.ref}
                        placeholder="0"
                      />
                    )}
                  />
                </Field>
                <Field label="Precio mínimo de venta">
                  <Controller
                    control={control}
                    name="minSalePrice"
                    render={({ field }) => (
                      <ThousandsInput
                        name={field.name}
                        value={field.value}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        ref={field.ref}
                        placeholder="0"
                        disabled
                      />
                    )}
                  />
                </Field>
              </div>
            </section>
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t-2 border-ui-border-medium flex justify-end gap-3 bg-surface-raised">
            <button type="button" onClick={onClose} className="btn-secondary px-4 py-2 text-sm">
              Cancelar
            </button>
            <button type="submit" disabled={isPending} className="btn-primary px-5 py-2 text-sm">
              {isPending ? 'Guardando...' : isEdit ? 'Guardar cambios' : 'Crear producto'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
