import type { DocumentType } from '../types'

// Sustantivo del documento de origen para el aviso de conversión: preventa o remisión.
export const sourceTypeLabel = (type: DocumentType) => (type === 'REM' ? 'remisión' : 'preventa')
