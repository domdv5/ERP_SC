import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  confirmDocument,
  voidDocument,
  deleteDocument,
  duplicateDocument,
  printDocument,
} from '../../api'
import type { VoidDocumentPayload } from '../../types'
import { extractPrintErrorMessage, parseMissingStockError } from '../../documents.utils'
import { invalidateAfterDocumentChange } from '@/lib/invalidation'
import { getApiErrorMessage } from '@/lib/api-error'

interface UseDocumentActionsParams {
  id: string | undefined
  sourceDocumentId: string | undefined
  isOfficialType: boolean
}

export function useDocumentActions({
  id,
  sourceDocumentId,
  isOfficialType,
}: UseDocumentActionsParams) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const [confirmOpen, setConfirmOpen] = useState(false)
  const [voidOpen, setVoidOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [releaseOpen, setReleaseOpen] = useState(false)
  const [missingStockOpen, setMissingStockOpen] = useState(false)

  const invalidate = () => invalidateAfterDocumentChange(queryClient, [id, sourceDocumentId])

  const { mutate: confirmCurrentDocument, isPending: isConfirming } = useMutation({
    mutationFn: () => confirmDocument(id!),
    onSuccess: () => {
      invalidate()
      setConfirmOpen(false)
      toast.success(
        isOfficialType
          ? 'Operación confirmada. No se movió inventario.'
          : 'Operación confirmada. El inventario fue actualizado.',
      )
    },
    onError: (error: unknown) => {
      const missingItems = parseMissingStockError(error)
      if (missingItems) {
        // El 409 trae la lista al momento de confirmar: reemplaza la del chip, que pudo quedar vieja
        queryClient.setQueryData(['document', id, 'missing-stock'], missingItems)
        setConfirmOpen(false)
        setMissingStockOpen(true)
        return
      }
      toast.error(getApiErrorMessage(error, 'Error al confirmar la operación'))
    },
  })

  const { mutate: voidCurrentDocument, isPending: isVoiding } = useMutation({
    mutationFn: (body: VoidDocumentPayload) => voidDocument(id!, body),
    onSuccess: () => {
      invalidate()
      setVoidOpen(false)
      toast.success(
        isOfficialType
          ? 'Operación anulada. Ya no cuenta en el libro de facturas.'
          : 'Operación anulada. Los movimientos de inventario fueron revertidos.',
      )
    },
    onError: (error: unknown) => {
      toast.error(getApiErrorMessage(error, 'Error al anular la operación'))
    },
  })

  const { mutate: deleteCurrentDocument, isPending: isDeleting } = useMutation({
    mutationFn: () => deleteDocument(id!),
    onSuccess: () => {
      invalidateAfterDocumentChange(queryClient, [id, sourceDocumentId])
      toast.success('Operación eliminada correctamente')
      navigate('/documents')
    },
    onError: (error: unknown) => {
      toast.error(getApiErrorMessage(error, 'Error al eliminar la operación'))
    },
  })

  const { mutate: duplicateCurrentDocument, isPending: isDuplicating } = useMutation({
    mutationFn: () => duplicateDocument(id!),
    onSuccess: (newDoc) => {
      invalidateAfterDocumentChange(queryClient)
      const newDocNumber = `${newDoc.type}-${String(newDoc.number).padStart(6, '0')}`
      toast.success(`Compra duplicada como ${newDocNumber}, editable como borrador.`)
      navigate(`/documents/${newDoc.id}/edit`)
    },
    onError: (error: unknown) => {
      toast.error(getApiErrorMessage(error, 'Error al duplicar la operación'))
    },
  })

  const { mutate: printCurrentDocument, isPending: isPrinting } = useMutation({
    mutationFn: () => printDocument(id!),
    onSuccess: (blob) => {
      const url = URL.createObjectURL(blob)
      window.open(url, '_blank')
      // La pestaña nueva necesita el enlace del PDF mientras carga; se libera después de un
      // rato en vez de al instante.
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
    },
    onError: async (error: unknown) => {
      const message = await extractPrintErrorMessage(error)
      toast.error(message ?? 'Error al generar el PDF')
    },
  })

  return {
    confirmOpen,
    setConfirmOpen,
    voidOpen,
    setVoidOpen,
    deleteOpen,
    setDeleteOpen,
    releaseOpen,
    setReleaseOpen,
    missingStockOpen,
    setMissingStockOpen,
    confirmCurrentDocument,
    isConfirming,
    voidCurrentDocument,
    isVoiding,
    deleteCurrentDocument,
    isDeleting,
    duplicateCurrentDocument,
    isDuplicating,
    printCurrentDocument,
    isPrinting,
  }
}

export type DocumentActions = ReturnType<typeof useDocumentActions>
