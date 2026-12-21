import { Controller } from 'react-hook-form'
import { X, Plus, Trash2, Lock, Pencil, Check } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { getFirstErrorMessage } from '@/lib/form-errors'
import {
  CityPicker,
  FormField,
  FormInput,
  FormSelect,
  RequiredFieldsLegend,
  RequiredMark,
  ThousandsInput,
} from '@/components/shared'
import type { CustomerBranchInput, ThirdPartyDetail } from '../types'
import {
  WITHHOLDING_AGENT_TYPE_OPTIONS,
  TAX_REGIME_OPTIONS,
  IVA_RESPONSIBLE_OPTIONS,
  DOCUMENT_TYPES,
  DOCUMENT_LABELS,
} from '../third-parties.constants'
import type { ThirdPartyFormValues } from './third-party-form.schema'
import { useThirdPartyForm } from './useThirdPartyForm'

interface ThirdPartyFormProps {
  open: boolean
  onClose: () => void
  onSubmit: (data: ThirdPartyFormValues) => void
  onRenameBrand?: (brandId: string, newName: string) => Promise<void>
  onUpdateBranch?: (branchId: string, data: CustomerBranchInput) => Promise<unknown>
  isPending: boolean
  defaultValues?: ThirdPartyDetail
}

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (value: boolean) => void
  label: string
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={cn(
        'flex items-center gap-2 px-3 py-2 rounded-lg border text-sm font-medium transition-all',
        checked
          ? 'border-brand-secondary bg-brand-secondary/10 text-brand-secondary-dark'
          : 'border-ui-border-medium bg-surface text-content-muted hover:border-ui-border',
      )}
    >
      <span
        className={cn(
          'w-4 h-4 rounded border-2 flex items-center justify-center transition-all',
          checked ? 'border-brand-secondary bg-brand-secondary' : 'border-ui-border-medium',
        )}
      >
        {checked && <span className="text-white text-[10px] leading-none">✓</span>}
      </span>
      {label}
    </button>
  )
}

export function ThirdPartyForm({
  open,
  onClose,
  onSubmit,
  onRenameBrand,
  onUpdateBranch,
  isPending,
  defaultValues,
}: ThirdPartyFormProps) {
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    control,
    personType,
    isCustomer,
    isSupplier,
    brands,
    branches,
    verificationDigit,
    isEdit,
    canCustomer,
    canSupplier,
    canSeller,
    canReceiver,
    canSetCreditLimit,
    brandInput,
    setBrandInput,
    editingBrand,
    editingValue,
    setEditingValue,
    brandIds,
    branchDraft,
    setBranchDraft,
    editingBranch,
    branchEdit,
    setBranchEdit,
    cancelRenameRef,
    addBrand,
    removeBrand,
    addBranch,
    removeBranch,
    startBranchEdit,
    confirmBranchEdit,
    startRename,
    confirmRename,
    submitForm,
  } = useThirdPartyForm({ open, onSubmit, onRenameBrand, onUpdateBranch, defaultValues })

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />

      <div className="relative bg-surface rounded-2xl border-2 border-ui-border-medium shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-ui-border gradient-dark">
          <div>
            <h2 className="text-white font-semibold">
              {isEdit ? 'Editar tercero' : 'Nuevo tercero'}
            </h2>
            <p className="text-white/50 text-xs mt-0.5">Completa la información del tercero</p>
          </div>
          <button onClick={onClose} className="text-white/50 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <form
          onSubmit={handleSubmit(submitForm as never, (formErrors) =>
            toast.error(getFirstErrorMessage(formErrors)),
          )}
          noValidate
          className="flex flex-col flex-1 overflow-hidden"
        >
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
            <RequiredFieldsLegend />

            {/* Tipo de persona */}
            <div>
              <label className="block text-sm font-medium text-content-secondary mb-2">
                Tipo de persona
                <RequiredMark />
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['natural', 'juridica'] as const).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setValue('personType', type)}
                    className={cn(
                      'py-2.5 rounded-md text-sm font-medium border-2 transition-colors',
                      personType === type
                        ? 'selected-ink'
                        : 'border-ui-border-medium text-content-muted bg-surface hover:bg-surface-hover',
                    )}
                  >
                    {type === 'natural' ? 'Persona Natural' : 'Persona Jurídica'}
                  </button>
                ))}
              </div>
            </div>

            {/* Campos condicionales por tipo */}
            {personType === 'natural' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Nombres" required>
                  <FormInput {...register('firstName')} placeholder="Ej. Juan Carlos" />
                </FormField>
                <FormField label="Apellidos" required>
                  <FormInput {...register('lastName')} placeholder="Ej. Pérez Gómez" />
                </FormField>
              </div>
            ) : (
              <FormField label="Razón social" required>
                <FormInput {...register('name')} placeholder="Nombre de la empresa" />
              </FormField>
            )}

            {/* Documento */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField label="Tipo de documento" required>
                <FormSelect {...register('documentType')}>
                  {DOCUMENT_TYPES.map((documentType) => (
                    <option key={documentType} value={documentType}>
                      {DOCUMENT_LABELS[documentType]}
                    </option>
                  ))}
                </FormSelect>
              </FormField>
              <FormField label="Número de documento" required>
                <div className="flex items-center gap-2">
                  <FormInput
                    {...register('documentNumber')}
                    placeholder="Ej. 1234567890"
                    className="flex-1 min-w-0"
                  />
                  {verificationDigit !== null && (
                    <output
                      aria-label="Dígito de verificación"
                      className="shrink-0 px-3 py-2 text-sm font-mono whitespace-nowrap rounded-md border-2 border-ui-border-medium bg-surface-raised text-content"
                    >
                      DV: {verificationDigit}
                    </output>
                  )}
                </div>
              </FormField>
            </div>

            {/* Contacto */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField label="Email">
                <FormInput {...register('email')} type="email" placeholder="correo@ejemplo.com" />
              </FormField>
              <FormField label="Teléfono">
                <FormInput {...register('phone')} placeholder="Ej. 3001234567" />
              </FormField>
            </div>

            <FormField label="Dirección">
              <FormInput {...register('address')} placeholder="Dirección completa" />
            </FormField>

            <CityPicker
              key={`${open}-${defaultValues?.id ?? 'new'}`}
              value={watch('cityCode') ?? ''}
              onChange={(code) => setValue('cityCode', code, { shouldDirty: true })}
              showLabels
            />

            {/* Roles */}
            <div>
              <label className="block text-sm font-medium text-content-secondary mb-2">
                Roles del tercero
                <RequiredMark />
              </label>
              <div className="flex flex-wrap gap-2">
                {canCustomer && (
                  <Toggle
                    checked={!!isCustomer}
                    onChange={(value) => setValue('isCustomer', value)}
                    label="Cliente"
                  />
                )}
                {canSupplier && (
                  <Toggle
                    checked={!!isSupplier}
                    onChange={(value) => setValue('isSupplier', value)}
                    label="Proveedor"
                  />
                )}
                {canSeller && (
                  <Toggle
                    checked={!!watch('isSeller')}
                    onChange={(value) => setValue('isSeller', value)}
                    label="Vendedor"
                  />
                )}
                {canReceiver && (
                  <Toggle
                    checked={!!watch('isReceiver')}
                    onChange={(value) => setValue('isReceiver', value)}
                    label="Recibe mercancía"
                  />
                )}
              </div>
            </div>

            {/* Campos de cliente */}
            {isCustomer && (
              <div className="p-4 rounded-xl border border-brand-secondary/20 bg-brand-secondary/5 space-y-4">
                <p className="text-sm font-medium text-brand-secondary-dark">Datos de cliente</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField label="Límite de crédito">
                    {/* Vacío va como null (undefined lo repone RHF con el valor original); el schema lo coacciona a 0. */}
                    <Controller
                      control={control}
                      name="creditLimit"
                      render={({ field }) => (
                        <ThousandsInput
                          name={field.name}
                          value={field.value ?? undefined}
                          onChange={(value) => field.onChange(value ?? null)}
                          onBlur={field.onBlur}
                          ref={field.ref}
                          placeholder="0"
                          disabled={!canSetCreditLimit}
                        />
                      )}
                    />
                  </FormField>
                  <FormField label="Descuento (%)">
                    <FormInput
                      {...register('discount')}
                      type="number"
                      step="0.01"
                      min="0"
                      max="100"
                      placeholder="0.00"
                    />
                  </FormField>
                </div>
                <div>
                  <label className="block text-sm font-medium text-content-secondary mb-1">
                    Sucursales
                  </label>
                  <div className="grid grid-cols-[1fr_1fr_1fr_auto] gap-2 mb-2">
                    <FormInput
                      value={branchDraft.name}
                      onChange={(event) =>
                        setBranchDraft((draft) => ({ ...draft, name: event.target.value }))
                      }
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault()
                          addBranch()
                        }
                      }}
                      placeholder="Nombre de la sucursal"
                    />
                    <FormInput
                      value={branchDraft.address}
                      onChange={(event) =>
                        setBranchDraft((draft) => ({ ...draft, address: event.target.value }))
                      }
                      placeholder="Dirección"
                    />
                    <FormInput
                      value={branchDraft.phone}
                      onChange={(event) =>
                        setBranchDraft((draft) => ({ ...draft, phone: event.target.value }))
                      }
                      placeholder="Teléfono"
                    />
                    <button
                      type="button"
                      onClick={addBranch}
                      className="btn-secondary px-3 py-2 flex items-center gap-1 text-sm shrink-0"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                  <CityPicker
                    key={`draft-${branches.length}`}
                    value={branchDraft.cityCode}
                    onChange={(cityCode, cityLabel) =>
                      setBranchDraft((draft) => ({ ...draft, cityCode, cityLabel }))
                    }
                    className="mb-2"
                  />
                  <div className="space-y-1.5">
                    {branches.map((branch, index) =>
                      editingBranch === index ? (
                        <div key={branch.id ?? `new-${index}`} className="space-y-2">
                          <div className="grid grid-cols-[1fr_1fr_1fr_auto] gap-2">
                            <FormInput
                              value={branchEdit.name}
                              onChange={(event) =>
                                setBranchEdit((draft) => ({ ...draft, name: event.target.value }))
                              }
                              placeholder="Nombre"
                            />
                            <FormInput
                              value={branchEdit.address}
                              onChange={(event) =>
                                setBranchEdit((draft) => ({
                                  ...draft,
                                  address: event.target.value,
                                }))
                              }
                              placeholder="Dirección"
                            />
                            <FormInput
                              value={branchEdit.phone}
                              onChange={(event) =>
                                setBranchEdit((draft) => ({ ...draft, phone: event.target.value }))
                              }
                              placeholder="Teléfono"
                            />
                            <button
                              type="button"
                              onClick={() => confirmBranchEdit(index)}
                              className="btn-primary px-3 py-2 flex items-center"
                              title="Guardar sucursal"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                          </div>
                          <CityPicker
                            value={branchEdit.cityCode}
                            onChange={(cityCode, cityLabel) =>
                              setBranchEdit((draft) => ({ ...draft, cityCode, cityLabel }))
                            }
                          />
                        </div>
                      ) : (
                        <div
                          key={branch.id ?? `new-${index}`}
                          className="flex items-center gap-3 px-3 py-2 bg-surface border border-ui-border-medium rounded-lg text-sm"
                        >
                          <span className="font-medium text-content">{branch.name}</span>
                          <span className="flex-1 truncate text-xs text-content-muted">
                            {[branch.address, branch.cityLabel, branch.phone]
                              .filter(Boolean)
                              .join(' · ')}
                          </span>
                          <button
                            type="button"
                            onClick={() => startBranchEdit(index)}
                            className="text-content-faint hover:text-brand-secondary transition-colors"
                            title="Editar sucursal"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeBranch(index)}
                            className={cn(
                              'transition-colors',
                              branch.id
                                ? 'text-content-faint cursor-not-allowed'
                                : 'text-content-faint hover:text-red-500',
                            )}
                            title={branch.id ? 'No se puede eliminar' : 'Quitar sucursal'}
                          >
                            {branch.id ? (
                              <Lock className="w-3.5 h-3.5" />
                            ) : (
                              <Trash2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      ),
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Campos de proveedor */}
            {isSupplier && (
              <div className="p-4 rounded-xl border border-blue-200 bg-blue-50 dark:border-blue-500/20 dark:bg-blue-500/10 space-y-4">
                <p className="text-sm font-medium text-blue-700 dark:text-blue-400">
                  Datos de proveedor
                </p>
                <FormField label="Número interno" required>
                  <FormInput {...register('internalNumber')} type="number" placeholder="Ej. 1001" />
                </FormField>
                <FormField label="Condiciones de descuento">
                  <textarea
                    {...register('discountNotes')}
                    rows={3}
                    placeholder="Ej: 10% en compras mayores a $500.000, descuento especial en referencias X e Y..."
                    className="input-hard w-full px-3 py-2 text-sm placeholder:text-content-faint resize-none"
                  />
                </FormField>
                <div>
                  <label className="block text-sm font-medium text-content-secondary mb-1">
                    Marcas
                    <RequiredMark />
                  </label>
                  <div className="flex gap-2 mb-2">
                    <FormInput
                      value={brandInput}
                      onChange={(event) => setBrandInput(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault()
                          addBrand()
                        }
                      }}
                      placeholder="Nombre de la marca"
                    />
                    <button
                      type="button"
                      onClick={addBrand}
                      className="btn-secondary px-3 py-2 flex items-center gap-1 text-sm shrink-0"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {brands.map((brand) => {
                      const isOriginal = brandIds.has(brand)
                      if (editingBrand === brand) {
                        return (
                          <span
                            key={brand}
                            className="flex items-center gap-1 px-1.5 py-0.5 bg-surface border border-brand-secondary rounded-full"
                          >
                            <input
                              autoFocus
                              value={editingValue}
                              onChange={(event) => setEditingValue(event.target.value)}
                              onBlur={() => confirmRename(brand)}
                              onKeyDown={(event) => {
                                if (event.key === 'Enter') {
                                  event.preventDefault()
                                  event.currentTarget.blur()
                                }
                                if (event.key === 'Escape') {
                                  event.preventDefault()
                                  cancelRenameRef.current = true
                                  event.currentTarget.blur()
                                }
                              }}
                              className="text-xs bg-transparent text-content outline-none w-28"
                            />
                          </span>
                        )
                      }
                      return (
                        <span
                          key={brand}
                          className="flex items-center gap-1 px-2.5 py-1 bg-surface border border-ui-border-medium rounded-full text-xs text-content-secondary"
                        >
                          <span
                            onDoubleClick={() => startRename(brand)}
                            className="cursor-text select-none"
                            title="Doble clic para editar"
                          >
                            {brand}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeBrand(brand)}
                            className={cn(
                              'transition-colors',
                              isOriginal
                                ? 'text-content-faint cursor-not-allowed'
                                : 'text-content-faint hover:text-red-500',
                            )}
                            title={isOriginal ? 'No se puede eliminar' : 'Eliminar marca'}
                          >
                            {isOriginal ? (
                              <Lock className="w-3 h-3" />
                            ) : (
                              <Trash2 className="w-3 h-3" />
                            )}
                          </button>
                        </span>
                      )
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Perfil tributario */}
            {(isCustomer || isSupplier) && (
              <div className="p-4 rounded-xl border border-ui-border-medium bg-surface-raised space-y-4">
                <p className="text-sm font-medium text-content-secondary">Perfil tributario</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <FormField label="Responsable de IVA">
                    <FormSelect {...register('ivaResponsible')}>
                      <option value="">Sin especificar</option>
                      {IVA_RESPONSIBLE_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </FormSelect>
                  </FormField>
                  <FormField label="Tipo de retenedor especial">
                    <FormSelect {...register('withholdingAgentType')}>
                      <option value="">Sin especificar</option>
                      {WITHHOLDING_AGENT_TYPE_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </FormSelect>
                  </FormField>
                  <FormField label="Régimen de tributación">
                    <FormSelect {...register('taxRegime')}>
                      <option value="">Sin especificar</option>
                      {TAX_REGIME_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </FormSelect>
                  </FormField>
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t-2 border-ui-border-medium flex justify-end gap-3 bg-surface-raised">
            <button type="button" onClick={onClose} className="btn-secondary px-4 py-2 text-sm">
              Cancelar
            </button>
            <button type="submit" disabled={isPending} className="btn-primary px-5 py-2 text-sm">
              {isPending ? 'Guardando...' : isEdit ? 'Guardar cambios' : 'Crear tercero'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
