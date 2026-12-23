import { useEffect, useRef } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getDocument } from '../../api'
import { getInvoiceRefreshInterval } from '../document-detail.rules'

export function useDocumentDetail(id: string | undefined) {
  const queryClient = useQueryClient()
  const waitingSinceRef = useRef<number | null>(null)

  const documentQuery = useQuery({
    queryKey: ['document', id],
    queryFn: () => getDocument(id!),
    staleTime: 5 * 60 * 1000,
    enabled: Boolean(id),
    refetchInterval: (query) => {
      const waitedMs = waitingSinceRef.current ? Date.now() - waitingSinceRef.current : 0
      return getInvoiceRefreshInterval(query.state.data?.electronicInvoice?.state, waitedMs)
    },
  })
  const isWaitingInvoice = documentQuery.data?.electronicInvoice?.state === 'in_process'

  useEffect(() => {
    if (!isWaitingInvoice) return
    waitingSinceRef.current = Date.now()
    return () => {
      waitingSinceRef.current = null
      void queryClient.invalidateQueries({ queryKey: ['documents'] })
    }
  }, [id, isWaitingInvoice, queryClient])

  // Un reintento puede no cambiar el estado: vuelve a contar desde cero
  const restartInvoiceWait = () => {
    waitingSinceRef.current = Date.now()
  }

  return { documentQuery, isWaitingInvoice, restartInvoiceWait }
}
