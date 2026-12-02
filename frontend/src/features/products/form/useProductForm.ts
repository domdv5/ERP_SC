import { useEffect, useMemo, useRef, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { getBrands, getGenders, getCategories } from '../api'
import type { ProductListItem } from '../types'
import { productFormSchema, type ProductFormValues } from './product-form.schema'
import { mapProductToFormValues } from './product-form.utils'

export function useProductForm(open: boolean, defaultValues?: ProductListItem) {
  const isEdit = !!defaultValues

  const [suffix, setSuffix] = useState('')
  // Guarda el código original al abrir el form en modo edición; sirve para autocompletar el código anterior
  const originalCodeRef = useRef('')

  const { register, handleSubmit, reset, control, setValue } = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema) as never,
    defaultValues: {
      code: '',
      legacyCode: '',
      description: '',
      brandId: '',
      genderId: '',
      categoryId: '',
      // undefined = campo vacío (se ve el "0" de fondo); el input con miles lo maneja.
      salePrice: undefined,
      minSalePrice: undefined,
      unitOfMeasure: 'unidad',
    },
  })

  useEffect(() => {
    if (open) {
      originalCodeRef.current = defaultValues?.code ?? ''
      reset(mapProductToFormValues(defaultValues))
      setSuffix('')
    }
  }, [open, defaultValues, reset])

  const { data: brands = [] } = useQuery({
    queryKey: ['brands'],
    queryFn: getBrands,
    staleTime: Infinity,
  })
  const { data: genders = [] } = useQuery({
    queryKey: ['genders'],
    queryFn: getGenders,
    staleTime: Infinity,
  })
  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: getCategories,
    staleTime: Infinity,
  })

  const genderIdValue = useWatch({ control, name: 'genderId' })
  const brandIdValue = useWatch({ control, name: 'brandId' })
  const categoryIdValue = useWatch({ control, name: 'categoryId' })
  const salePriceValue = useWatch({ control, name: 'salePrice' })
  const legacyCodeValue = useWatch({ control, name: 'legacyCode' })

  const prefix = useMemo(() => {
    const gender = genders.find((item) => item.id === genderIdValue)
    const brand = brands.find((item) => item.id === brandIdValue)
    const category = categories.find((item) => item.id === categoryIdValue)
    if (!gender || !brand?.supplier || !category) return ''
    return `${gender.code}${String(brand.supplier.internalNumber).padStart(3, '0')}${category.code}`
  }, [genderIdValue, brandIdValue, categoryIdValue, genders, brands, categories])

  // Mantiene el campo `code` al día: en creación con cada cambio, en edición solo cuando se escribe el sufijo
  useEffect(() => {
    if (!isEdit) {
      setValue('code', prefix + suffix.toUpperCase())
    } else if (suffix) {
      // Se escribió un sufijo nuevo: actualiza el código y guarda el original como código anterior
      setValue('code', prefix + suffix.toUpperCase())
      if (originalCodeRef.current) setValue('legacyCode', originalCodeRef.current)
    } else {
      // Se borró el sufijo: vuelve al código original
      setValue('code', originalCodeRef.current)
      setValue('legacyCode', defaultValues?.legacyCode ?? '')
    }
  }, [prefix, suffix, isEdit, setValue, defaultValues?.legacyCode])

  // Precio mínimo = precio de venta − 2%, siempre calculado (campo disabled); vacío si el precio de venta está vacío, nunca NaN.
  useEffect(() => {
    const salePrice = Number(salePriceValue)
    const next =
      Number.isFinite(salePrice) && salePrice > 0 ? Math.round(salePrice * 0.98) : undefined
    setValue('minSalePrice', next as number)
  }, [salePriceValue, setValue])

  const newCode = prefix + suffix.toUpperCase()
  const codeChanged = isEdit && suffix !== '' && newCode !== originalCodeRef.current

  return {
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
  }
}
