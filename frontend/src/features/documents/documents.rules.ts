import { DOC_TYPE_SELECT_OPTIONS, NOT_IN_OPERATION_FORM } from './documents.constants'

export function operationFormTypes(permissions: readonly string[]) {
  return DOC_TYPE_SELECT_OPTIONS.filter(
    (option) =>
      !NOT_IN_OPERATION_FORM.has(option.value) &&
      permissions.includes(`document.create.${option.value}`),
  )
}
