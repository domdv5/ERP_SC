import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth.store'
import { canAssignThirdPartyRole } from '../third-party-permissions.rules'
import { calculateTypedVerificationDigit } from '../document-number.rules'
import { EMPTY_BRANCH } from '../third-parties.constants'
import type { UseThirdPartyFormOptions } from '../types'
import { thirdPartyFormSchema, type ThirdPartyFormValues } from './third-party-form.schema'
import { buildThirdPartyEmptyValues, flattenDefaults } from './third-party-form.utils'

export function useThirdPartyForm({
  open,
  onSubmit,
  onRenameBrand,
  onUpdateBranch,
  defaultValues,
}: UseThirdPartyFormOptions) {
  const [brandInput, setBrandInput] = useState('')
  const [editingBrand, setEditingBrand] = useState<string | null>(null)
  const [editingValue, setEditingValue] = useState('')
  const [brandIds, setBrandIds] = useState<Map<string, string>>(
    () => new Map(defaultValues?.supplier?.brands?.map((brand) => [brand.name, brand.id]) ?? []),
  )
  const [branchDraft, setBranchDraft] = useState(EMPTY_BRANCH)
  const [editingBranch, setEditingBranch] = useState<number | null>(null)
  const [branchEdit, setBranchEdit] = useState(EMPTY_BRANCH)
  const cancelRenameRef = useRef(false)
  const isEdit = !!defaultValues

  const permissions = useAuthStore((state) => state.user?.permissions ?? [])
  const canCustomer = canAssignThirdPartyRole('customer', permissions)
  const canSupplier = canAssignThirdPartyRole('supplier', permissions)
  const canSeller = canAssignThirdPartyRole('seller', permissions)
  const canReceiver = canAssignThirdPartyRole('receiver', permissions)
  const canSetCreditLimit = permissions.includes('customer.credit.update')
  // Quien solo puede asignar cliente (ej. billing) crea terceros con ese tipo ya marcado.
  const onlyCustomer = canCustomer && !canSupplier && !canSeller && !canReceiver

  const { register, handleSubmit, watch, setValue, reset, control } = useForm<ThirdPartyFormValues>(
    {
      resolver: zodResolver(thirdPartyFormSchema) as never,
      defaultValues: {
        ...buildThirdPartyEmptyValues(onlyCustomer),
        ...(defaultValues ? flattenDefaults(defaultValues) : {}),
      },
    },
  )

  useEffect(() => {
    if (open) {
      reset({
        ...buildThirdPartyEmptyValues(onlyCustomer),
        ...(defaultValues ? flattenDefaults(defaultValues) : {}),
      })
      setBrandIds(
        new Map(defaultValues?.supplier?.brands?.map((brand) => [brand.name, brand.id]) ?? []),
      )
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
  const documentType = watch('documentType')
  const documentNumber = watch('documentNumber')
  const verificationDigit =
    documentType === 'NIT' ? calculateTypedVerificationDigit(documentNumber ?? '') : null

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

  function removeBrand(brandName: string) {
    if (brandIds.has(brandName)) {
      toast.info(
        'Las marcas existentes no se pueden eliminar porque pueden tener productos asignados.',
      )
      return
    }
    setValue(
      'brands',
      brands.filter((brand) => brand !== brandName),
      { shouldValidate: true, shouldDirty: true },
    )
  }

  function hasBranchName(name: string, skipIndex?: number) {
    return branches.some(
      (branch, index) =>
        index !== skipIndex && branch.name.trim().toLowerCase() === name.toLowerCase(),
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
      branches.filter((_, branchIndex) => branchIndex !== index),
      { shouldDirty: true },
    )
  }

  function startBranchEdit(index: number) {
    const branch = branches[index]
    setEditingBranch(index)
    setBranchEdit({
      name: branch.name,
      address: branch.address ?? '',
      cityCode: branch.cityCode ?? '',
      cityLabel: branch.cityLabel ?? '',
      phone: branch.phone ?? '',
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
      branches.map((branch, branchIndex) =>
        branchIndex === index ? { ...branch, ...data, cityLabel: branchEdit.cityLabel } : branch,
      ),
      { shouldDirty: true },
    )
    setEditingBranch(null)
  }

  function startRename(brandName: string) {
    setEditingBrand(brandName)
    setEditingValue(brandName)
  }

  // Solo se crean marcas que no están en brandIds (las renombradas ya viven ahí). undefined, no [], o el backend falla su validación de "no vacío".
  const submitForm = (data: ThirdPartyFormValues) => {
    const derivedName = `${data.firstName ?? ''} ${data.lastName ?? ''}`.trim()
    const finalName =
      data.personType === 'natural' ? data.name?.trim() || derivedName : (data.name ?? '').trim()
    const newBrands = (data.brands ?? []).filter((brandName) => !brandIds.has(brandName))
    const newBranches = (data.branches ?? [])
      .filter((branch) => !branch.id)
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
      setBrandIds((previous) => {
        const next = new Map(previous)
        next.delete(oldName)
        next.set(newName, brandId)
        return next
      })
    }
    setValue(
      'brands',
      brands.map((brandName) => (brandName === oldName ? newName : brandName)),
      { shouldValidate: true, shouldDirty: true },
    )
  }

  return {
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
  }
}
