import { TYPE_LABEL } from './document-form.constants'

export const typeLabelFor = (type: string) => TYPE_LABEL[type] ?? 'operación'
