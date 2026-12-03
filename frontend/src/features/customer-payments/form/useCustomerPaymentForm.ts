import { useEffect, useRef } from 'react'
import { useForm, useFieldArray } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { getCustomerPaymentOpenItems, createCustomerPayment } from '../api'
import {
  customerPaymentFormSchema,
  type CustomerPaymentFormValues,
} from './customer-payment-form.schema'
import { calculateCreditPending } from './customer-payment-form.rules'
import { customerPaymentEmptyValues } from './customer-payment-form.utils'
import { NO_BRANCH } from '../customer-payments.constants'
import { canUseCredit, findCreditOverflowIndex } from '@/lib/credit-application'
import type { CreateCustomerPaymentPayload, CustomerPaymentBranch } from '../types'
import { useCustomerBranches } from '@/hooks/useCustomerBranches'
import { getApiErrorMessage } from '@/lib/api-error'
import { invalidateThirdParties } from '@/lib/invalidation'

// Toda la lógica de negocio del form de Recibos de Caja (carga, cuadre, envío) — la página solo arma el layout
export function useCustomerPaymentForm() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  // Se regenera por cliente (abajo): reusar la key entre clientes daría 409 en vez de crear el nuevo recibo
  const idempotencyKeyRef = useRef(crypto.randomUUID())

  const {
    control,
    register,
    watch,
    setValue,
    reset,
    handleSubmit,
    formState: { errors },
  } = useForm<CustomerPaymentFormValues>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(customerPaymentFormSchema) as any,
    defaultValues: customerPaymentEmptyValues(),
  })

  const receivablesArray = useFieldArray({ control, name: 'receivables' })
  const paymentsArray = useFieldArray({ control, name: 'payments' })
  const creditsArray = useFieldArray({ control, name: 'credits' })

  const clientId = watch('clientId')

  const branchId = watch('customerBranchId')

  const { branches: activeBranches, isLoading: isLoadingActiveBranches } = useCustomerBranches(
    clientId || undefined,
  )

  const { data: allOpenItems, isLoading: isLoadingAllOpenItems } = useQuery({
    queryKey: ['customer-payments-open-items', clientId, 'all'],
    queryFn: () => getCustomerPaymentOpenItems(clientId),
    enabled: Boolean(clientId),
    staleTime: 30 * 1000,
  })
  const isLoadingBranches = isLoadingActiveBranches || isLoadingAllOpenItems

  // Suma las sucursales inactivas que todavía tienen facturas pendientes: si no, esas facturas no se podrían cobrar.
  const branches: CustomerPaymentBranch[] = [...activeBranches]
  for (const receivable of allOpenItems?.receivables ?? []) {
    const branch = receivable.document.customerBranch
    if (branch && !branches.some((existingBranch) => existingBranch.id === branch.id))
      branches.push(branch)
  }
  const hasBranches = branches.length > 0
  const awaitingBranch = hasBranches && !branchId

  // Con sucursales solo se ofrece "Sin sucursal" si el cliente tiene facturas pendientes sin sucursal
  const hasUnbranchedItems = (allOpenItems?.receivables ?? []).some(
    (receivable) => !receivable.document.customerBranch,
  )

  const openItemsBranch = hasBranches ? branchId : undefined
  const { data: openItems, isLoading: isLoadingOpenItemsQuery } = useQuery({
    queryKey: ['customer-payments-open-items', clientId, openItemsBranch ?? 'all'],
    queryFn: () => getCustomerPaymentOpenItems(clientId, openItemsBranch),
    enabled: Boolean(clientId) && !isLoadingBranches && !awaitingBranch,
    staleTime: 30 * 1000,
  })
  const isLoadingOpenItems = isLoadingBranches || isLoadingOpenItemsQuery

  function changeClient() {
    setValue('customerBranchId', '')
    receivablesArray.replace([])
    creditsArray.replace([])
  }

  // Cambiar de sucursal descarta las filas: el recibo solo cobra facturas de una sucursal
  function changeBranch(next: string) {
    setValue('customerBranchId', next)
    receivablesArray.replace([])
    creditsArray.replace([])
  }

  // Cambiar de cliente reinicia las filas: las CxC de uno no aplican a otro
  useEffect(() => {
    if (!openItems) return
    // Un refresco del mismo cliente (ej. tras registrar un excedente) conserva lo ya marcado y escrito
    const previousReceivables = new Map(
      watch('receivables').map((receivable) => [receivable.accountReceivableId, receivable]),
    )
    const previousCredits = new Map(
      watch('credits').map((credit) => [credit.customerCreditId, credit]),
    )
    // balance llega como string (Decimal de Prisma); sin Number() acá zod rechaza el default con "expected number"
    receivablesArray.replace(
      openItems.receivables.map((receivable) => {
        const previous = previousReceivables.get(receivable.id)
        return {
          accountReceivableId: receivable.id,
          balance: Number(receivable.balance),
          selected: previous?.selected ?? false,
          amount: previous?.amount ?? Number(receivable.balance),
        }
      }),
    )
    creditsArray.replace(
      (openItems.credits ?? [])
        .filter((credit) => credit.usableIn === 'administracion')
        .map((credit) => ({
          customerCreditId: credit.id,
          balance: Number(credit.balance),
          // Un saldo ya marcado sigue marcado, por su saldo nuevo completo
          amount: (previousCredits.get(credit.id)?.amount ?? 0) > 0 ? Number(credit.balance) : 0,
        })),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openItems])

  useEffect(() => {
    idempotencyKeyRef.current = crypto.randomUUID()
  }, [clientId, branchId])

  const watchedReceivables = watch('receivables')
  const watchedPayments = watch('payments')

  const selectedReceivables = watchedReceivables.filter(
    (watchedReceivable) => watchedReceivable.selected,
  )
  const totalAbonos = selectedReceivables.reduce(
    (sum, selectedReceivable) => sum + (Number(selectedReceivable.amount) || 0),
    0,
  )
  const totalPayments = watchedPayments.reduce(
    (sum, watchedPayment) => sum + (Number(watchedPayment.amount) || 0),
    0,
  )
  const hasDiscount = watch('hasDiscount')
  const discount = hasDiscount ? Number(watch('discountAmount')) || 0 : 0
  const watchedCredits = watch('credits')
  const totalCredits = watchedCredits.reduce(
    (sum, watchedCredit) => sum + (Number(watchedCredit.amount) || 0),
    0,
  )
  const expectedPayments = totalAbonos - discount - totalCredits
  // Un saldo marcado nunca se suelta solo: si ya no cabe se bloquea el guardado y la fila muestra el error
  const creditOverflowIndex = findCreditOverflowIndex(
    watchedCredits.map((watchedCredit) => Number(watchedCredit.amount) || 0),
    totalAbonos - discount,
  )
  const cuadraOk =
    Math.round(totalPayments) === Math.round(expectedPayments) && creditOverflowIndex < 0

  function setReceivableAmount(accountReceivableId: string, next: number) {
    const index = watch('receivables').findIndex(
      (receivable) => receivable.accountReceivableId === accountReceivableId,
    )
    if (index < 0) return
    const balance = watch(`receivables.${index}.balance`)
    const clamped = Number.isNaN(next) || next < 0 ? 0 : Math.min(next, balance)
    setValue(`receivables.${index}.amount`, clamped)
  }

  // Un saldo se aplica completo o no se aplica
  function toggleCredit(index: number, used: boolean) {
    setValue(`credits.${index}.amount`, used ? watch(`credits.${index}.balance`) : 0)
  }

  function canUseCreditAt(index: number): boolean {
    const amounts = watchedCredits.map((watchedCredit) => Number(watchedCredit.amount) || 0)
    return canUseCredit(
      watchedCredits[index]?.balance ?? 0,
      calculateCreditPending(totalAbonos, discount, amounts, index),
    )
  }

  function toggleReceivable(accountReceivableId: string, selected: boolean) {
    const index = watch('receivables').findIndex(
      (receivable) => receivable.accountReceivableId === accountReceivableId,
    )
    if (index < 0) return
    setValue(`receivables.${index}.selected`, selected)
    // El descuento solo va sobre facturas saldadas completas
    if (selected && watch('hasDiscount')) {
      setValue(`receivables.${index}.amount`, watch(`receivables.${index}.balance`))
    }
  }

  function toggleDiscount(enabled: boolean) {
    setValue('hasDiscount', enabled)
    if (!enabled) {
      setValue('discountReason', '')
      setValue('discountAmount', 0)
      return
    }
    watch('receivables').forEach((receivable, index) => {
      if (receivable.selected) setValue(`receivables.${index}.amount`, receivable.balance)
    })
  }

  const { mutateAsync: createCustomerPaymentMutateAsync, isPending: isCreating } = useMutation({
    mutationFn: createCustomerPayment,
  })

  async function submitCustomerPayment(values: CustomerPaymentFormValues) {
    const payload: CreateCustomerPaymentPayload = {
      clientId: values.clientId,
      customerBranchId:
        hasBranches && values.customerBranchId !== NO_BRANCH
          ? values.customerBranchId || undefined
          : undefined,
      date: values.date,
      notes: values.notes || undefined,
      idempotencyKey: idempotencyKeyRef.current,
      receivables: values.receivables
        .filter((receivable) => receivable.selected)
        .map((receivable) => ({
          accountReceivableId: receivable.accountReceivableId,
          amount: receivable.amount,
        })),
      payments: values.payments
        .filter((payment) => payment.amount > 0)
        .map((payment) => ({
          method: payment.method,
          amount: payment.amount,
          reference: payment.reference || undefined,
          bank: payment.bank || undefined,
        })),
      discount:
        values.hasDiscount && values.discountReason !== ''
          ? { reason: values.discountReason, amount: values.discountAmount }
          : undefined,
      credits: values.credits
        .filter((credit) => credit.amount > 0)
        .map((credit) => ({ customerCreditId: credit.customerCreditId, amount: credit.amount })),
    }

    try {
      const customerPayment = await createCustomerPaymentMutateAsync(payload)
      queryClient.invalidateQueries({ queryKey: ['accounts-receivable'] })
      queryClient.invalidateQueries({ queryKey: ['customer-payments'] })
      queryClient.invalidateQueries({ queryKey: ['excesses'] })
      invalidateThirdParties(queryClient)
      queryClient.invalidateQueries({ queryKey: ['customer-payments-open-items', values.clientId] })
      toast.success(`Recibo de caja RC-${customerPayment.number} registrado correctamente`)
      navigate(`/customer-payments/${customerPayment.id}`)
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Error al registrar el recibo de caja'))
      // No invalidamos open-items acá: repoblaría receivables debajo del diálogo todavía abierto — el caller lo hace al cerrarlo
      throw error
    }
  }

  return {
    control,
    register,
    watch,
    setValue,
    reset,
    handleSubmit,
    receivablesFields: receivablesArray.fields,
    creditFields: creditsArray.fields,
    toggleCredit,
    canUseCreditAt,
    creditOverflowIndex,
    totalCredits,
    paymentsArray,
    errors,
    setReceivableAmount,
    toggleReceivable,
    toggleDiscount,
    hasDiscount,
    discount,
    expectedPayments,
    totalAbonos,
    totalPayments,
    cuadraOk,
    openItems,
    isLoadingOpenItems,
    branches,
    isLoadingBranches,
    hasUnbranchedItems,
    awaitingBranch,
    changeClient,
    changeBranch,
    hasClient: Boolean(clientId),
    submitCustomerPayment,
    isSubmitting: isCreating,
  }
}
