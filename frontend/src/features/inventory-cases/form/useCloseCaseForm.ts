import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { closeInventoryCase } from '../api'
import { invalidateInventoryCases } from '@/lib/invalidation'
import type { InventoryCaseDocumentRef } from '../types'
import { closeCaseSchema, type CloseCaseFormData } from './close-case-form.schema'
import { CLOSE_CASE_EMPTY_VALUES } from './close-case-form.utils'
import { getApiErrorMessage } from '@/lib/api-error'

export function useCloseCaseForm(caseId: string, originDocument: InventoryCaseDocumentRef | null) {
  const queryClient = useQueryClient()
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<CloseCaseFormData>({
    resolver: zodResolver(closeCaseSchema),
    defaultValues: CLOSE_CASE_EMPTY_VALUES,
  })

  const justificationLength = watch('justification')?.length ?? 0

  const { mutate: closeCase, isPending } = useMutation({
    mutationFn: (data: CloseCaseFormData) =>
      closeInventoryCase(caseId, { ...data, originDocumentId: originDocument?.id }),
    onSuccess: () => {
      invalidateInventoryCases(queryClient)
      toast.success('Caso cerrado')
    },
    onError: (error: unknown) => {
      toast.error(getApiErrorMessage(error, 'Error al cerrar el caso'))
      // Un 409 (otra persona lo cerró) deja la pantalla vieja: se recarga el detalle.
      invalidateInventoryCases(queryClient)
    },
  })

  return { register, handleSubmit, errors, justificationLength, isPending, closeCase }
}
