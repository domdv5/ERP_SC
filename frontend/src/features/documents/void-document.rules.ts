import type { DocumentType, DocumentVoidReason, VoidDocumentPayload } from './types'
import { DOCUMENT_VOID_REASONS_BY_TYPE } from './documents.constants'

export function getVoidReasonsForType(type: DocumentType): readonly DocumentVoidReason[] | null {
  return DOCUMENT_VOID_REASONS_BY_TYPE[type] ?? null
}

// Devuelve el cuerpo a enviar, o null si falta el motivo o "Otro" no trae texto.
export function buildVoidPayload(
  reason: DocumentVoidReason | '',
  reasonOther: string,
): VoidDocumentPayload | null {
  if (reason === '') return null
  if (reason !== 'otro') return { reason }
  const trimmedOther = reasonOther.trim()
  return trimmedOther ? { reason, reasonOther: trimmedOther } : null
}
