import { useEffect, useMemo, useRef, useState } from 'react'
import type { SelectedCredit } from '../types'

import { useQuery } from '@tanstack/react-query'

import { getAvailableCustomerCredits } from '../../api'

import { canUseCredit, suggestCreditAmounts } from '@/lib/credit-application'

import { toNumericCredits } from '../checkout.rules'

interface UseAppliedCreditsArgs {
  thirdPartyId: string
  official: boolean
  total: number
  grandTotal: number
}

export function useAppliedCredits({
  thirdPartyId,
  official,
  total,
  grandTotal,
}: UseAppliedCreditsArgs) {
  // Saldos a favor disponibles del cliente. Se consultan también en contado: un saldo a favor
  // se puede aplicar tanto a una venta de contado como a una a crédito.
  const { data: availableCreditsData } = useQuery({
    queryKey: ['customer-available-credits', thirdPartyId],
    queryFn: () => getAvailableCustomerCredits(thirdPartyId),
    enabled: Boolean(thirdPartyId) && !official,
    staleTime: 30 * 1000,
  })

  const availableCredits = useMemo(
    () => (official ? [] : toNumericCredits(availableCreditsData?.credits ?? [])),
    [official, availableCreditsData],
  )
  // Monto aplicado por cada saldo a favor (id del saldo → 0 o su saldo completo).
  const [creditAmounts, setCreditAmounts] = useState<Record<string, number>>({})
  // Por-crédito, no global: marcar un saldo no congela la propuesta de los demás, que sigue recalculando mientras sube el total.
  const creditsTouchedRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    creditsTouchedRef.current = new Set()
  }, [thirdPartyId])

  // Propone los saldos completos más antiguos que caben; los marcados a mano nunca se sueltan solos.
  useEffect(() => {
    setCreditAmounts((prev) => {
      const touched = creditsTouchedRef.current
      const manual = availableCredits
        .filter((credit) => touched.has(credit.id) && (prev[credit.id] ?? 0) > 0)
        .map((credit) => ({ id: credit.id, amount: credit.balance }))
      const manualSum = manual.reduce((sum, credit) => sum + credit.amount, 0)
      const proposal = suggestCreditAmounts(
        availableCredits.filter((credit) => !touched.has(credit.id)),
        Math.max(total - manualSum, 0),
      )

      const next: Record<string, number> = {}
      availableCredits.forEach((credit) => {
        next[credit.id] = 0
      })
      manual.forEach((manualCredit) => {
        next[manualCredit.id] = manualCredit.amount
      })
      proposal.forEach((proposedCredit) => {
        next[proposedCredit.id] = proposedCredit.amount
      })
      return next
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [thirdPartyId, availableCreditsData, total, official])

  // Cada saldo marcado va completo; si no caben todos, creditsOverTotal bloquea la venta (nunca se envía Σ > total).
  const selectedCredits: SelectedCredit[] = availableCredits
    .filter((credit) => (creditAmounts[credit.id] ?? 0) > 0)
    .map((credit) => ({ customerCreditId: credit.id, amount: credit.balance }))
  const creditsApplied = selectedCredits.reduce((sum, credit) => sum + credit.amount, 0)
  const creditsOverTotal = Math.round(creditsApplied * 100) > Math.round(total * 100)
  const totalToPay = Math.max(grandTotal - creditsApplied, 0)
  const appliedAmounts = Object.fromEntries(
    selectedCredits.map((credit) => [credit.customerCreditId, credit.amount]),
  )

  function setCreditUsed(creditId: string, used: boolean) {
    const balance = availableCredits.find((credit) => credit.id === creditId)?.balance ?? 0
    creditsTouchedRef.current.add(creditId)
    setCreditAmounts((prev) => ({ ...prev, [creditId]: used ? balance : 0 }))
  }

  // Un saldo marcado siempre se puede soltar; uno sin marcar solo entra si cabe completo en lo que falta.
  function canUseCreditById(creditId: string): boolean {
    if (creditId in appliedAmounts) return true
    const balance = availableCredits.find((credit) => credit.id === creditId)?.balance ?? 0
    return canUseCredit(balance, total - creditsApplied)
  }

  return {
    availableCredits,
    totalAvailable: availableCreditsData?.totalAvailable ?? 0,
    creditAmounts: appliedAmounts,
    setCreditUsed,
    canUseCredit: canUseCreditById,
    selectedCredits,
    creditsApplied,
    creditsOverTotal,
    totalToPay,
  }
}
