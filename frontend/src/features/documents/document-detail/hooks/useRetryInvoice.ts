import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { getApiErrorMessage } from '@/lib/api-error'
import { retryElectronicInvoice } from '../../api'

interface UseRetryInvoiceParams {
  documentId: string
  onRetried: () => void
}

export function useRetryInvoice({ documentId, onRetried }: UseRetryInvoiceParams) {
  const queryClient = useQueryClient()

  const { mutate: retryInvoice, isPending: isRetrying } = useMutation({
    mutationFn: () => retryElectronicInvoice(documentId),
    onSuccess: () => {
      onRetried()
      void queryClient.invalidateQueries({ queryKey: ['document', documentId] })
      void queryClient.invalidateQueries({ queryKey: ['documents'] })
      toast.success('Se enviará de nuevo en unos segundos')
    },
    onError: (error: unknown) => {
      toast.error(getApiErrorMessage(error, 'Error al reintentar el envío de la factura'))
    },
  })

  return { retryInvoice, isRetrying }
}
