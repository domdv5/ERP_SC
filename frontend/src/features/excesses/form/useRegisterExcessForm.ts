import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useDebounce } from 'use-debounce'
import { toast } from 'sonner'
import type { ExcessPartyType } from '@contracts/excesses'

import { createExcess } from '../api'
import { getThirdParties } from '@/features/third-parties'
import { useCustomerBranches } from '@/hooks/useCustomerBranches'
import type { ComboboxOption } from '@/components/shared'
import { invalidateAfterExcessChange } from '@/lib/invalidation'
import { getApiErrorMessage } from '@/lib/api-error'
import { todayInBogota } from '@/lib/format'
import { NO_BRANCH } from '../excesses.constants'
import { buildCreateExcessBody, findBranchesState, findExcessFormError } from '../excesses.rules'

export function useRegisterExcessForm(activePartyType: ExcessPartyType) {
  const queryClient = useQueryClient()
  const today = todayInBogota()

  const [partyType, setPartyType] = useState<ExcessPartyType>(activePartyType)
  const [thirdPartyId, setThirdPartyId] = useState('')
  const [thirdPartyName, setThirdPartyName] = useState('')
  const [thirdPartySearch, setThirdPartySearch] = useState('')
  const [branchId, setBranchId] = useState('')
  const [amount, setAmount] = useState<number | undefined>(undefined)
  const [date, setDate] = useState(today)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  // Se marca al instante: un doble clic rápido no crea dos excedentes
  const isSubmittingRef = useRef(false)
  // Misma clave en los reintentos; cambia al editar el formulario o tras registrar (los campos se limpian)
  const idempotencyKeyRef = useRef(crypto.randomUUID())

  const isCustomer = partyType === 'customer'
  const [debouncedSearch] = useDebounce(thirdPartySearch, 400)

  const { data: searchData, isLoading: isLoadingParties } = useQuery({
    queryKey: ['third-parties-search-excess', partyType, debouncedSearch],
    queryFn: () =>
      getThirdParties({
        search: debouncedSearch,
        page: 1,
        limit: 30,
        isCustomer: isCustomer ? true : undefined,
        isSupplier: isCustomer ? undefined : true,
      }),
    staleTime: 2 * 60 * 1000,
    enabled: debouncedSearch.length >= 1,
  })

  const {
    branches,
    hasLoaded: hasLoadedBranches,
    isLoading: isLoadingBranches,
    isError: isBranchesError,
    isFetching: isFetchingBranches,
    refetch: refetchBranches,
  } = useCustomerBranches(isCustomer && thirdPartyId ? thirdPartyId : undefined)
  const hasBranches = isCustomer && branches.length > 0
  const branchesState = findBranchesState({
    isWaiting: isCustomer && Boolean(thirdPartyId),
    isLoading: isLoadingBranches,
    isError: isBranchesError,
    hasLoaded: hasLoadedBranches,
  })

  const searchOptions: ComboboxOption[] = (searchData?.items ?? []).map((party) => ({
    id: party.id,
    label: party.name,
    sublabel: party.documentNumber,
  }))
  const partyOptions =
    thirdPartyId && !debouncedSearch
      ? [
          { id: thirdPartyId, label: thirdPartyName },
          ...searchOptions.filter((option) => option.id !== thirdPartyId),
        ]
      : searchOptions

  const { mutateAsync, isPending } = useMutation({ mutationFn: createExcess })

  useEffect(() => {
    idempotencyKeyRef.current = crypto.randomUUID()
  }, [partyType, thirdPartyId, branchId, amount, date])

  const [prevActivePartyType, setPrevActivePartyType] = useState(activePartyType)
  if (prevActivePartyType !== activePartyType) {
    setPrevActivePartyType(activePartyType)
    changePartyType(activePartyType)
  }

  function changePartyType(next: ExcessPartyType) {
    setPartyType(next)
    setThirdPartyId('')
    setThirdPartyName('')
    setThirdPartySearch('')
    setBranchId('')
    setErrorMessage(null)
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    const values = { thirdPartyId, hasBranches, branchesState, branchId, amount, date, today }
    const formError = findExcessFormError(values)
    if (formError) return setErrorMessage(formError)
    if (isSubmittingRef.current) return
    isSubmittingRef.current = true
    setErrorMessage(null)

    try {
      await mutateAsync(buildCreateExcessBody(partyType, values, idempotencyKeyRef.current))
      invalidateAfterExcessChange(queryClient)
      toast.success('Excedente registrado correctamente')
      setThirdPartyId('')
      setThirdPartyName('')
      setThirdPartySearch('')
      setBranchId('')
      setAmount(undefined)
      setDate(todayInBogota())
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Error al registrar el excedente'))
    } finally {
      isSubmittingRef.current = false
    }
  }

  const branchName =
    branchId && branchId !== NO_BRANCH
      ? branches.find((branch) => branch.id === branchId)?.name
      : undefined
  const receiptScope = branchName
    ? 'esa sucursal'
    : hasBranches && !branchId
      ? 'la sucursal que elijas'
      : 'sus cuentas sin sucursal'
  const partyLabel = thirdPartyName
    ? branchName
      ? `${thirdPartyName} — ${branchName}`
      : thirdPartyName
    : null

  return {
    today,
    isCustomer,
    thirdPartyId,
    setThirdPartyId,
    setThirdPartyName,
    thirdPartySearch,
    setThirdPartySearch,
    branchId,
    setBranchId,
    amount,
    setAmount,
    date,
    setDate,
    error: errorMessage,
    setError: setErrorMessage,
    isLoadingParties,
    partyOptions,
    branches,
    hasBranches,
    branchesState,
    isLoadingBranches,
    isFetchingBranches,
    refetchBranches,
    isPending,
    changePartyType,
    handleSubmit,
    receiptScope,
    partyLabel,
  }
}
