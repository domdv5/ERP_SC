import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useDebounce } from 'use-debounce'
import type { UseFormWatch } from 'react-hook-form'
import { getThirdParties, type ThirdPartyDetail } from '@/features/third-parties'
import { useCustomerBranches } from '@/hooks/useCustomerBranches'
import type { ComboboxOption } from '@/components/shared'
import type { DocumentFormValues } from '../document-form.schema'
import type { DocumentTypeFlags } from '../document-type-flags.rules'
import type { SupplierBrandOption } from '../types'

// Las marcas bajo el nombre: en la empresa se reconoce al proveedor por ellas
function supplierSublabel(thirdParty: ThirdPartyDetail) {
  if (!thirdParty.isSupplier) return undefined
  const brandNames = thirdParty.supplier?.brands.map((brand) => brand.name) ?? []
  return brandNames.length > 0 ? `Marcas: ${brandNames.join(', ')}` : 'Proveedor'
}

export function useDocumentParties(
  watch: UseFormWatch<DocumentFormValues>,
  { needsSupplier, needsCustomer, needsSeller, needsReceiver, needsBrand }: DocumentTypeFlags,
) {
  // Búsqueda de tercero: proveedor en compras y devoluciones, cliente en preventas y remisiones.
  const [thirdPartySearch, setThirdPartySearch] = useState('')
  const [debouncedThirdPartySearch] = useDebounce(thirdPartySearch, 400)
  const [thirdPartySelectedName, setThirdPartySelectedName] = useState('')
  // Marcas activas del proveedor elegido (solo compras y devoluciones).
  const [selectedSupplierBrands, setSelectedSupplierBrands] = useState<SupplierBrandOption[]>([])
  // Condiciones de descuento del proveedor elegido, solo informativas (no se calcula nada).
  // Se muestran en un aviso, solo en compras.
  const [selectedSupplierDiscountNotes, setSelectedSupplierDiscountNotes] = useState<
    string | undefined
  >()

  // Vendedora: solo preventas y remisiones.
  const [sellerSearch, setSellerSearch] = useState('')
  const [debouncedSellerSearch] = useDebounce(sellerSearch, 400)
  const [sellerSelectedName, setSellerSelectedName] = useState('')
  const [receiverSearch, setReceiverSearch] = useState('')
  const [debouncedReceiverSearch] = useDebounce(receiverSearch, 400)
  const [receiverSelectedName, setReceiverSelectedName] = useState('')

  const hasThirdPartySearch = debouncedThirdPartySearch.length >= 1

  const { data: thirdPartyData, isLoading: isLoadingThirdParties } = useQuery({
    queryKey: ['third-parties-search', debouncedThirdPartySearch, needsCustomer],
    queryFn: () =>
      getThirdParties({
        search: debouncedThirdPartySearch || undefined,
        page: 1,
        limit: 30,
        isSupplier: needsSupplier ? true : undefined,
        isCustomer: needsCustomer ? true : undefined,
      }),
    staleTime: 2 * 60 * 1000,
    enabled: (needsSupplier || needsCustomer) && hasThirdPartySearch,
  })

  const hasSellerSearch = debouncedSellerSearch.length >= 1

  const { data: sellerData, isLoading: isLoadingSeller } = useQuery({
    queryKey: ['third-parties-search-seller', debouncedSellerSearch],
    queryFn: () =>
      getThirdParties({
        search: debouncedSellerSearch || undefined,
        page: 1,
        limit: 30,
        isSeller: true,
      }),
    staleTime: 2 * 60 * 1000,
    enabled: needsSeller && hasSellerSearch,
  })

  const hasReceiverSearch = debouncedReceiverSearch.length >= 1

  const { data: receiverData, isLoading: isLoadingReceiver } = useQuery({
    queryKey: ['third-parties-search-receiver', debouncedReceiverSearch],
    queryFn: () =>
      getThirdParties({
        search: debouncedReceiverSearch || undefined,
        page: 1,
        limit: 30,
        isReceiver: true,
      }),
    staleTime: 2 * 60 * 1000,
    enabled: needsReceiver && hasReceiverSearch,
  })

  // Opciones de tercero: proveedor en compras y devoluciones, cliente en preventas y remisiones.
  const thirdPartyOptions: ComboboxOption[] = (thirdPartyData?.items ?? []).map(
    (thirdParty: ThirdPartyDetail) => ({
      id: thirdParty.id,
      label: thirdParty.name,
      sublabel: needsCustomer ? undefined : supplierSublabel(thirdParty),
    }),
  )

  const currentThirdPartyId = watch('thirdPartyId') ?? ''
  const currentBrandId = watch('brandId')
  // El buscador y el escáner solo aceptan estas marcas: en la compra, únicamente la elegida.
  const allowedBrandIds = selectedSupplierBrands
    .map((brand) => brand.id)
    .filter((brandId) => !needsBrand || brandId === currentBrandId)
  const { branches: customerBranches, isLoading: isLoadingBranches } = useCustomerBranches(
    needsCustomer ? currentThirdPartyId : undefined,
  )

  const thirdPartyDisplayOptions: ComboboxOption[] =
    currentThirdPartyId && !debouncedThirdPartySearch
      ? [
          { id: currentThirdPartyId, label: thirdPartySelectedName },
          ...thirdPartyOptions.filter((option) => option.id !== currentThirdPartyId),
        ]
      : thirdPartyOptions

  // Opciones de vendedora: solo preventas y remisiones.
  const sellerOptions: ComboboxOption[] = (sellerData?.items ?? []).map(
    (thirdParty: ThirdPartyDetail) => ({
      id: thirdParty.id,
      label: thirdParty.name,
    }),
  )

  const currentSellerId = watch('sellerId') ?? ''

  const sellerDisplayOptions: ComboboxOption[] =
    currentSellerId && !debouncedSellerSearch
      ? [
          { id: currentSellerId, label: sellerSelectedName },
          ...sellerOptions.filter((option) => option.id !== currentSellerId),
        ]
      : sellerOptions

  const receiverOptions: ComboboxOption[] = (receiverData?.items ?? []).map(
    (thirdParty: ThirdPartyDetail) => ({
      id: thirdParty.id,
      label: thirdParty.name,
    }),
  )

  const currentReceiverId = watch('receiverId') ?? ''

  const receiverDisplayOptions: ComboboxOption[] =
    currentReceiverId && !debouncedReceiverSearch
      ? [
          { id: currentReceiverId, label: receiverSelectedName },
          ...receiverOptions.filter((option) => option.id !== currentReceiverId),
        ]
      : receiverOptions

  const findThirdParty = (thirdPartyId: string) =>
    thirdPartyData?.items.find((thirdParty: ThirdPartyDetail) => thirdParty.id === thirdPartyId)

  const clearSelections = () => {
    setThirdPartySelectedName('')
    setSellerSelectedName('')
    setReceiverSelectedName('')
    setSelectedSupplierBrands([])
    setSelectedSupplierDiscountNotes(undefined)
  }

  return {
    thirdPartySearch,
    setThirdPartySearch,
    thirdPartySelectedName,
    setThirdPartySelectedName,
    isLoadingThirdParties,
    thirdPartyDisplayOptions,
    currentThirdPartyId,
    findThirdParty,
    customerBranches,
    isLoadingBranches,
    selectedSupplierBrands,
    setSelectedSupplierBrands,
    allowedBrandIds,
    selectedSupplierDiscountNotes,
    setSelectedSupplierDiscountNotes,
    sellerSearch,
    setSellerSearch,
    setSellerSelectedName,
    isLoadingSeller,
    sellerDisplayOptions,
    receiverSearch,
    setReceiverSearch,
    setReceiverSelectedName,
    isLoadingReceiver,
    receiverDisplayOptions,
    clearSelections,
  }
}

export type DocumentParties = ReturnType<typeof useDocumentParties>
