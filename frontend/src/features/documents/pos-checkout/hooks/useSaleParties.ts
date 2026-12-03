import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useDebounce } from 'use-debounce'
import { getThirdParties, type ThirdPartyDetail } from '@/features/third-parties'
import { useCustomerBranches } from '@/hooks/useCustomerBranches'
import type { ComboboxOption } from '@/components/shared'
import type { DocumentDetail } from '../../types'

export function useSaleParties() {
  const [thirdPartyId, setThirdPartyId] = useState('')
  const [thirdPartySelectedName, setThirdPartySelectedName] = useState('')
  const [customerBranchId, setCustomerBranchId] = useState('')
  const [thirdPartySearch, setThirdPartySearch] = useState('')
  const [debouncedThirdPartySearch] = useDebounce(thirdPartySearch, 400)
  const hasThirdPartySearch = debouncedThirdPartySearch.length >= 1

  const { data: thirdPartyData, isLoading: isLoadingThirdParties } = useQuery({
    queryKey: ['third-parties-search-pos-customer', debouncedThirdPartySearch],
    queryFn: () =>
      getThirdParties({
        search: debouncedThirdPartySearch || undefined,
        page: 1,
        limit: 30,
        isCustomer: true,
      }),
    staleTime: 2 * 60 * 1000,
    enabled: hasThirdPartySearch,
  })

  const thirdPartyOptions: ComboboxOption[] = (thirdPartyData?.items ?? []).map(
    (thirdParty: ThirdPartyDetail) => ({
      id: thirdParty.id,
      label: thirdParty.name,
    }),
  )
  const thirdPartyDisplayOptions: ComboboxOption[] =
    thirdPartyId && !debouncedThirdPartySearch
      ? [
          { id: thirdPartyId, label: thirdPartySelectedName },
          ...thirdPartyOptions.filter((thirdPartyOption) => thirdPartyOption.id !== thirdPartyId),
        ]
      : thirdPartyOptions

  const { branches: customerBranches, isLoading: isLoadingBranches } =
    useCustomerBranches(thirdPartyId)
  const needsBranch = customerBranches.length > 0

  const [sellerId, setSellerId] = useState('')
  const [sellerSelectedName, setSellerSelectedName] = useState('')
  const [sellerSearch, setSellerSearch] = useState('')
  const [debouncedSellerSearch] = useDebounce(sellerSearch, 400)
  const hasSellerSearch = debouncedSellerSearch.length >= 1

  const { data: sellerData, isLoading: isLoadingSeller } = useQuery({
    queryKey: ['third-parties-search-pos-seller', debouncedSellerSearch],
    queryFn: () =>
      getThirdParties({
        search: debouncedSellerSearch || undefined,
        page: 1,
        limit: 30,
        isSeller: true,
      }),
    staleTime: 2 * 60 * 1000,
    enabled: hasSellerSearch,
  })

  const sellerOptions: ComboboxOption[] = (sellerData?.items ?? []).map(
    (thirdParty: ThirdPartyDetail) => ({
      id: thirdParty.id,
      label: thirdParty.name,
    }),
  )
  const sellerDisplayOptions: ComboboxOption[] =
    sellerId && !debouncedSellerSearch
      ? [
          { id: sellerId, label: sellerSelectedName },
          ...sellerOptions.filter((sellerOption) => sellerOption.id !== sellerId),
        ]
      : sellerOptions

  function selectCustomer(id: string, label: string) {
    setThirdPartyId(id)
    setThirdPartySelectedName(label)
    setCustomerBranchId('')
  }

  function selectSeller(id: string, label: string) {
    setSellerId(id)
    setSellerSelectedName(label)
  }

  function loadFromDocument(doc: DocumentDetail) {
    setThirdPartyId(doc.thirdParty?.id ?? '')
    setThirdPartySelectedName(doc.thirdParty?.name ?? '')
    setCustomerBranchId(doc.customerBranch?.id ?? '')
    setSellerId(doc.seller?.id ?? '')
    setSellerSelectedName(doc.seller?.name ?? '')
  }

  return {
    thirdPartyId,
    customerBranchId,
    setCustomerBranchId,
    thirdPartySearch,
    setThirdPartySearch,
    thirdPartyDisplayOptions,
    isLoadingThirdParties,
    customerBranches,
    isLoadingBranches,
    needsBranch,
    sellerId,
    sellerSearch,
    setSellerSearch,
    sellerDisplayOptions,
    isLoadingSeller,
    selectCustomer,
    selectSeller,
    loadFromDocument,
  }
}

export type SaleParties = ReturnType<typeof useSaleParties>
