import { useEffect, useRef, useState } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { X, Plus, Trash2, Lock, Pencil, Check } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { formatCityLabel } from '@/lib/format'
import { getFirstErrorMessage } from '@/lib/form-errors'
import { canAssignThirdPartyRole } from '@/lib/third-party-permissions'
import { useAuthStore } from '@/stores/auth.store'
import { CityPicker, ThousandsInput } from '@/components/shared'
import type {
  CityWithDepartment,
  CustomerBranchInput,
  DocumentType,
  PersonType,
  ThirdPartyDetail,
} from '@/types/third-party.types'
import {
  WITHHOLDING_AGENT_TYPE_OPTIONS,
  TAX_REGIME_OPTIONS,
  IVA_RESPONSIBLE_OPTIONS,
} from '@/pages/third-parties/third-parties.constants'

const branchSchema = z.object({
  id: z.string().optional(),
  name: z.string(),
  address: z.string().optional(),
  cityCode: z.string().optional(),
  cityLabel: z.string().optional(),
  phone: z.string().optional(),
})

const EMPTY_BRANCH = { name: '', address: '', cityCode: '', cityLabel: '', phone: '' }

function formatCity(city: CityWithDepartment | null | undefined) {
  return city ? formatCityLabel(city.name, city.department.name) : ''
}

const schema = z
  .object({
    name: z.string().optional(),
    personType: z.enum(['natural', 'juridica']),
    documentType: z.enum(['CC', 'NIT', 'CE', 'PAS', 'TI', 'RC']),
    documentNumber: z.string().min(1, 'Requerido'),
    firstName: z.string().optional(),
    lastName: z.string().optional(),
    email: z.string().email('Email inválido').optional().or(z.literal('')),
    phone: z.string().optional(),
    address: z.string().optional(),
    cityCode: z.string().optional(),
    ivaResponsible: z.string().optional(),
    withholdingAgentType: z.string().optional(),
    taxRegime: z.string().optional(),
    isSeller: z.boolean().optional(),
    isReceiver: z.boolean().optional(),
    isCustomer: z.boolean().optional(),
    isSupplier: z.boolean().optional(),
    creditLimit: z.coerce.number().min(0, 'No puede ser negativo').optional(),
    discount: z.coerce.number().min(0).max(100).optional(),
    internalNumber: z.coerce.number().int().min(1, 'Debe ser mayor a 0').optional(),
    discountNotes: z.string().max(500, 'Máximo 500 caracteres').optional(),
    brands: z.array(z.string()).optional(),
    branches: z.array(branchSchema).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.personType === 'natural') {
      if (!data.firstName?.trim())
        ctx.addIssue({
          code: 'custom',
          path: ['firstName'],
          message: 'Requerido para persona natural',
        })
      if (!data.lastName?.trim())
        ctx.addIssue({
          code: 'custom',
          path: ['lastName'],
          message: 'Requerido para persona natural',
        })
    }
    if (data.personType === 'juridica') {
      if (!data.name?.trim())
        ctx.addIssue({
          code: 'custom',
          path: ['name'],
          message: 'Requerido',
        })
      if (data.documentType !== 'NIT')
        ctx.addIssue({
          code: 'custom',
          path: ['documentType'],
          message: 'Persona jurídica debe usar NIT como tipo de documento',
        })
    }
    if (data.isSupplier) {
      if (!data.internalNumber)
        ctx.addIssue({
          code: 'custom',
          path: ['internalNumber'],
          message: 'Requerido para proveedor',
        })
      if (!data.brands?.length)
        ctx.addIssue({ code: 'custom', path: ['brands'], message: 'Agrega al menos una marca' })
    }
    if (!data.isCustomer && !data.isSupplier && !data.isSeller && !data.isReceiver) {
      ctx.addIssue({
        code: 'custom',
        path: ['isCustomer'],
        message: 'Selecciona al menos un rol: cliente, proveedor, vendedor o recibe mercancía',
      })
    }
  })

type FormValues = z.infer<typeof schema>

interface ThirdPartyFormProps {
  open: boolean
  onClose: () => void
  onSubmit: (data: FormValues) => void
  onRenameBrand?: (brandId: string, newName: string) => Promise<void>
  onUpdateBranch?: (branchId: string, data: CustomerBranchInput) => Promise<unknown>
  isPending: boolean
  defaultValues?: ThirdPartyDetail
}

const DOCUMENT_TYPES = ['CC', 'NIT', 'CE', 'PAS', 'TI', 'RC'] as const
const DOCUMENT_LABELS: Record<string, string> = {
  CC: 'Cédula de Ciudadanía',
  NIT: 'NIT',
  CE: 'Cédula Extranjera',
  PAS: 'Pasaporte',
  TI: 'Tarjeta de Identidad',
  RC: 'Registro Civil',
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-medium text-content-secondary mb-1">{label}</label>
      {children}
    </div>
  )
}

function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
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

function Select({ className, children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn('input-hard w-full px-3 py-2 text-sm', className)} {...props}>
      {children}
    </select>
  )
}

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (v: boolean) => void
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

function flattenDefaults(tp: ThirdPartyDetail): Partial<FormValues> {
  return {
    name: tp.name,
    personType: tp.personType as PersonType,
    documentType: tp.documentType as DocumentType,
    documentNumber: tp.documentNumber,
    firstName: tp.firstName ?? '',
    lastName: tp.lastName ?? '',
    email: tp.email ?? '',
    phone: tp.phone ?? '',
    address: tp.address ?? '',
    cityCode: tp.cityCode ?? '',
    ivaResponsible:
      tp.ivaResponsible === true ? 'true' : tp.ivaResponsible === false ? 'false' : '',
    withholdingAgentType: tp.withholdingAgentType ?? '',
    taxRegime: tp.taxRegime ?? '',
    isSeller: tp.isSeller ?? false,
    isReceiver: tp.isReceiver ?? false,
    isCustomer: tp.customer != null,
    isSupplier: tp.supplier != null,
    // Los montos llegan como texto (Decimal); se pasan a número para el input.
    creditLimit: tp.customer?.creditLimit != null ? Number(tp.customer.creditLimit) : undefined,
    discount: tp.customer?.discount != null ? Number(tp.customer.discount) : undefined,
    internalNumber: tp.supplier?.internalNumber,
    discountNotes: tp.supplier?.discountNotes ?? undefined,
    brands: tp.supplier?.brands?.map((b) => b.name) ?? [],
    branches:
      tp.customer?.branches?.map((b) => ({
        id: b.id,
        name: b.name,
        address: b.address ?? '',
        cityCode: b.cityCode ?? '',
        cityLabel: formatCity(b.city),
        phone: b.phone ?? '',
      })) ?? [],
  }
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
  const [brandInput, setBrandInput] = useState('')
  const [editingBrand, setEditingBrand] = useState<string | null>(null)
  const [editingValue, setEditingValue] = useState('')
  const [brandIds, setBrandIds] = useState<Map<string, string>>(
    () => new Map(defaultValues?.supplier?.brands?.map((b) => [b.name, b.id]) ?? []),
  )
  const [branchDraft, setBranchDraft] = useState(EMPTY_BRANCH)
  const [editingBranch, setEditingBranch] = useState<number | null>(null)
  const [branchEdit, setBranchEdit] = useState(EMPTY_BRANCH)
  const cancelRenameRef = useRef(false)
  const isEdit = !!defaultValues

  const permissions = useAuthStore((s) => s.user?.permissions ?? [])
  const canCustomer = canAssignThirdPartyRole('customer', permissions)
  const canSupplier = canAssignThirdPartyRole('supplier', permissions)
  const canSeller = canAssignThirdPartyRole('seller', permissions)
  const canReceiver = canAssignThirdPartyRole('receiver', permissions)
  const canSetCreditLimit = permissions.includes('customer.credit.update')
  // Quien solo puede asignar cliente (ej. billing) crea terceros con ese tipo ya marcado.
  const onlyCustomer = canCustomer && !canSupplier && !canSeller && !canReceiver

  const emptyValues = (): FormValues => ({
    personType: 'natural',
    documentType: 'CC',
    documentNumber: '',
    isCustomer: onlyCustomer,
    isSupplier: false,
    isSeller: false,
    isReceiver: false,
    brands: [],
    branches: [],
  })

  const { register, handleSubmit, watch, setValue, reset, control } = useForm<FormValues>({
    resolver: zodResolver(schema) as never,
    defaultValues: {
      ...emptyValues(),
      ...(defaultValues ? flattenDefaults(defaultValues) : {}),
    },
  })

  useEffect(() => {
    if (open) {
      reset({
        ...emptyValues(),
        ...(defaultValues ? flattenDefaults(defaultValues) : {}),
      })
      setBrandIds(new Map(defaultValues?.supplier?.brands?.map((b) => [b.name, b.id]) ?? []))
      setEditingBrand(null)
      setEditingBranch(null)
      setBranchDraft(EMPTY_BRANCH)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultValues, reset, onlyCustomer])

  const personType = watch('personType')
  const isCustomer = watch('isCustomer')
  const isSupplier = watch('isSupplier')
  const brands = watch('brands') ?? []
  const branches = watch('branches') ?? []
  const firstName = watch('firstName')
  const lastName = watch('lastName')

  // name = nombre + apellido, siempre calculado; sin campo visible, se manda solo internamente.
  useEffect(() => {
    if (personType !== 'natural') return
    setValue('name', `${firstName ?? ''} ${lastName ?? ''}`.trim())
  }, [firstName, lastName, personType, setValue])

  function addBrand() {
    const trimmed = brandInput.trim()
    if (!trimmed || brands.includes(trimmed)) return
    setValue('brands', [...brands, trimmed], { shouldValidate: true, shouldDirty: true })
    setBrandInput('')
  }

  function removeBrand(brand: string) {
    if (brandIds.has(brand)) {
      toast.info(
        'Las marcas existentes no se pueden eliminar porque pueden tener productos asignados.',
      )
      return
    }
    setValue(
      'brands',
      brands.filter((b) => b !== brand),
      { shouldValidate: true, shouldDirty: true },
    )
  }

  function hasBranchName(name: string, skipIndex?: number) {
    return branches.some(
      (b, i) => i !== skipIndex && b.name.trim().toLowerCase() === name.toLowerCase(),
    )
  }

  function addBranch() {
    const name = branchDraft.name.trim()
    if (!name) return
    if (hasBranchName(name)) {
      toast.error('Ya existe una sucursal con ese nombre')
      return
    }
    setValue(
      'branches',
      [
        ...branches,
        {
          name,
          address: branchDraft.address.trim(),
          cityCode: branchDraft.cityCode,
          cityLabel: branchDraft.cityLabel,
          phone: branchDraft.phone.trim(),
        },
      ],
      { shouldDirty: true },
    )
    setBranchDraft(EMPTY_BRANCH)
  }

  function removeBranch(index: number) {
    if (branches[index]?.id) {
      toast.info('Las sucursales guardadas no se pueden eliminar porque pueden tener ventas.')
      return
    }
    setValue(
      'branches',
      branches.filter((_, i) => i !== index),
      { shouldDirty: true },
    )
  }

  function startBranchEdit(index: number) {
    const b = branches[index]
    setEditingBranch(index)
    setBranchEdit({
      name: b.name,
      address: b.address ?? '',
      cityCode: b.cityCode ?? '',
      cityLabel: b.cityLabel ?? '',
      phone: b.phone ?? '',
    })
  }

  async function confirmBranchEdit(index: number) {
    const name = branchEdit.name.trim()
    if (!name) {
      toast.error('La sucursal necesita un nombre')
      return
    }
    if (hasBranchName(name, index)) {
      toast.error('Ya existe una sucursal con ese nombre')
      return
    }
    const data = {
      name,
      address: branchEdit.address.trim(),
      cityCode: branchEdit.cityCode,
      phone: branchEdit.phone.trim(),
    }
    const branchId = branches[index].id
    if (branchId && onUpdateBranch) {
      try {
        await onUpdateBranch(branchId, data)
      } catch {
        return
      }
    }
    setValue(
      'branches',
      branches.map((b, i) =>
        i === index ? { ...b, ...data, cityLabel: branchEdit.cityLabel } : b,
      ),
      { shouldDirty: true },
    )
    setEditingBranch(null)
  }

  function startRename(brand: string) {
    setEditingBrand(brand)
    setEditingValue(brand)
  }

  // Solo se crean marcas que no están en brandIds (las renombradas ya viven ahí). undefined, no [], o el backend falla su validación de "no vacío".
  const submitForm = (data: FormValues) => {
    const derivedName = `${data.firstName ?? ''} ${data.lastName ?? ''}`.trim()
    const finalName =
      data.personType === 'natural' ? data.name?.trim() || derivedName : (data.name ?? '').trim()
    const newBrands = (data.brands ?? []).filter((n) => !brandIds.has(n))
    const newBranches = (data.branches ?? [])
      .filter((b) => !b.id)
      .map(({ name, address, cityCode, phone }) => ({ name, address, cityCode, phone }))
    onSubmit({
      ...data,
      creditLimit: canSetCreditLimit ? data.creditLimit : undefined,
      branches: data.isCustomer && newBranches.length ? newBranches : undefined,
      name: finalName,
      brands: newBrands.length ? newBrands : undefined,
      ivaResponsible:
        data.ivaResponsible === 'true' ? true : data.ivaResponsible === 'false' ? false : null,
      withholdingAgentType: data.withholdingAgentType || null,
      taxRegime: data.taxRegime || null,
    } as never)
  }

  async function confirmRename(oldName: string) {
    setEditingBrand(null)
    if (cancelRenameRef.current) {
      cancelRenameRef.current = false
      return
    }
    const newName = editingValue.trim()
    if (!newName || newName === oldName) return
    const brandId = brandIds.get(oldName)
    if (brandId && onRenameBrand) {
      await onRenameBrand(brandId, newName)
      setBrandIds((prev) => {
        const m = new Map(prev)
        m.delete(oldName)
        m.set(newName, brandId)
        return m
      })
    }
    setValue(
      'brands',
      brands.map((b) => (b === oldName ? newName : b)),
      { shouldValidate: true, shouldDirty: true },
    )
  }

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
            {/* Tipo de persona */}
            <div>
              <label className="block text-sm font-medium text-content-secondary mb-2">
                Tipo de persona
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
                <Field label="Nombres">
                  <Input {...register('firstName')} placeholder="Ej. Juan Carlos" />
                </Field>
                <Field label="Apellidos">
                  <Input {...register('lastName')} placeholder="Ej. Pérez Gómez" />
                </Field>
              </div>
            ) : (
              <Field label="Razón social">
                <Input {...register('name')} placeholder="Nombre de la empresa" />
              </Field>
            )}

            {/* Documento */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Tipo de documento">
                <Select {...register('documentType')}>
                  {DOCUMENT_TYPES.map((dt) => (
                    <option key={dt} value={dt}>
                      {DOCUMENT_LABELS[dt]}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Número de documento">
                <Input {...register('documentNumber')} placeholder="Ej. 1234567890" />
              </Field>
            </div>

            {/* Contacto */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Email">
                <Input {...register('email')} type="email" placeholder="correo@ejemplo.com" />
              </Field>
              <Field label="Teléfono">
                <Input {...register('phone')} placeholder="Ej. 3001234567" />
              </Field>
            </div>

            <Field label="Dirección">
              <Input {...register('address')} placeholder="Dirección completa" />
            </Field>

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
              </label>
              <div className="flex flex-wrap gap-2">
                {canCustomer && (
                  <Toggle
                    checked={!!isCustomer}
                    onChange={(v) => setValue('isCustomer', v)}
                    label="Cliente"
                  />
                )}
                {canSupplier && (
                  <Toggle
                    checked={!!isSupplier}
                    onChange={(v) => setValue('isSupplier', v)}
                    label="Proveedor"
                  />
                )}
                {canSeller && (
                  <Toggle
                    checked={!!watch('isSeller')}
                    onChange={(v) => setValue('isSeller', v)}
                    label="Vendedor"
                  />
                )}
                {canReceiver && (
                  <Toggle
                    checked={!!watch('isReceiver')}
                    onChange={(v) => setValue('isReceiver', v)}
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
                  <Field label="Límite de crédito">
                    {/* Vacío va como null (undefined lo repone RHF con el valor original); el schema lo coacciona a 0. */}
                    <Controller
                      control={control}
                      name="creditLimit"
                      render={({ field }) => (
                        <ThousandsInput
                          name={field.name}
                          value={field.value ?? undefined}
                          onChange={(v) => field.onChange(v ?? null)}
                          onBlur={field.onBlur}
                          ref={field.ref}
                          placeholder="0"
                          disabled={!canSetCreditLimit}
                        />
                      )}
                    />
                  </Field>
                  <Field label="Descuento (%)">
                    <Input
                      {...register('discount')}
                      type="number"
                      step="0.01"
                      min="0"
                      max="100"
                      placeholder="0.00"
                    />
                  </Field>
                </div>
                <div>
                  <label className="block text-sm font-medium text-content-secondary mb-1">
                    Sucursales
                  </label>
                  <div className="grid grid-cols-[1fr_1fr_1fr_auto] gap-2 mb-2">
                    <Input
                      value={branchDraft.name}
                      onChange={(e) => setBranchDraft((d) => ({ ...d, name: e.target.value }))}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          addBranch()
                        }
                      }}
                      placeholder="Nombre de la sucursal"
                    />
                    <Input
                      value={branchDraft.address}
                      onChange={(e) => setBranchDraft((d) => ({ ...d, address: e.target.value }))}
                      placeholder="Dirección"
                    />
                    <Input
                      value={branchDraft.phone}
                      onChange={(e) => setBranchDraft((d) => ({ ...d, phone: e.target.value }))}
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
                      setBranchDraft((d) => ({ ...d, cityCode, cityLabel }))
                    }
                    className="mb-2"
                  />
                  <div className="space-y-1.5">
                    {branches.map((branch, index) =>
                      editingBranch === index ? (
                        <div key={branch.id ?? `new-${index}`} className="space-y-2">
                          <div className="grid grid-cols-[1fr_1fr_1fr_auto] gap-2">
                            <Input
                              value={branchEdit.name}
                              onChange={(e) =>
                                setBranchEdit((d) => ({ ...d, name: e.target.value }))
                              }
                              placeholder="Nombre"
                            />
                            <Input
                              value={branchEdit.address}
                              onChange={(e) =>
                                setBranchEdit((d) => ({ ...d, address: e.target.value }))
                              }
                              placeholder="Dirección"
                            />
                            <Input
                              value={branchEdit.phone}
                              onChange={(e) =>
                                setBranchEdit((d) => ({ ...d, phone: e.target.value }))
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
                              setBranchEdit((d) => ({ ...d, cityCode, cityLabel }))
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
                <Field label="Número interno">
                  <Input {...register('internalNumber')} type="number" placeholder="Ej. 1001" />
                </Field>
                <Field label="Condiciones de descuento">
                  <textarea
                    {...register('discountNotes')}
                    rows={3}
                    placeholder="Ej: 10% en compras mayores a $500.000, descuento especial en referencias X e Y..."
                    className="input-hard w-full px-3 py-2 text-sm placeholder:text-content-faint resize-none"
                  />
                </Field>
                <div>
                  <label className="block text-sm font-medium text-content-secondary mb-1">
                    Marcas
                  </label>
                  <div className="flex gap-2 mb-2">
                    <Input
                      value={brandInput}
                      onChange={(e) => setBrandInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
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
                              onChange={(e) => setEditingValue(e.target.value)}
                              onBlur={() => confirmRename(brand)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault()
                                  e.currentTarget.blur()
                                }
                                if (e.key === 'Escape') {
                                  e.preventDefault()
                                  cancelRenameRef.current = true
                                  e.currentTarget.blur()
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
                  <Field label="Responsable de IVA">
                    <Select {...register('ivaResponsible')}>
                      <option value="">Sin especificar</option>
                      {IVA_RESPONSIBLE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Tipo de retenedor especial">
                    <Select {...register('withholdingAgentType')}>
                      <option value="">Sin especificar</option>
                      {WITHHOLDING_AGENT_TYPE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Régimen de tributación">
                    <Select {...register('taxRegime')}>
                      <option value="">Sin especificar</option>
                      {TAX_REGIME_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </Select>
                  </Field>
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
