import { useEffect } from 'react'
import { useForm, useFieldArray } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { releaseItems } from '../api'
import { invalidateAfterDocumentChange } from '@/lib/invalidation'
import type { DocumentDetail, ReleaseItemsPayload } from '../types'
import { getApiErrorMessage } from '@/lib/api-error'
import { getPendingQuantity } from '../pending-items.rules'
import { releaseSchema, type ReleaseFormValues } from './release-items-form.schema'
import { releaseItemsEmptyValues } from './release-items-form.utils'

export function useReleaseItemsForm(open: boolean, doc: DocumentDetail, onClose: () => void) {
  const queryClient = useQueryClient()

  const { register, control, handleSubmit, reset, watch } = useForm<ReleaseFormValues>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(releaseSchema) as any,
    defaultValues: releaseItemsEmptyValues(),
  })

  const { fields, replace } = useFieldArray({ control, name: 'items' })

  useEffect(() => {
    if (!open) return
    replace(
      doc.documentItems.map((item) => {
        const pending = getPendingQuantity(item)
        return {
          documentItemId: item.id,
          productLabel: `${item.product.code} — ${item.product.description}`,
          pending,
          checked: false,
          quantity: pending,
        }
      }),
    )
    reset(undefined, { keepValues: true })
  }, [open, doc, replace, reset])

  const { mutate: doRelease, isPending } = useMutation({
    mutationFn: (payload: ReleaseItemsPayload) => releaseItems(doc.id, payload),
    onSuccess: () => {
      invalidateAfterDocumentChange(queryClient, [doc.id])
      toast.success('Stock liberado correctamente')
      onClose()
    },
    onError: (error: unknown) => {
      toast.error(
        getApiErrorMessage(
          error,
          'Error al liberar stock. Intenta nuevamente o contacta al administrador.',
        ),
      )
    },
  })

  const watchedItems = watch('items')

  const submitHandler = (data: ReleaseFormValues) => {
    const items = data.items
      .filter((item) => item.checked)
      .map((item) => ({ documentItemId: item.documentItemId, quantity: item.quantity }))
    doRelease({ items, notes: data.notes || undefined })
  }

  return { register, handleSubmit, fields, watchedItems, isPending, submitHandler }
}
