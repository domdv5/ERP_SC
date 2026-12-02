import { TYPE_LABEL } from './document-type-labels.constants'

export const typeLabelFor = (type: string) => TYPE_LABEL[type] ?? 'operación'
