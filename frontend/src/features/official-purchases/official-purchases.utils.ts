import type { ComboboxOption } from '@/components/shared'
import { ALL_SUPPLIERS_OPTION } from './official-purchases.constants'

// Con un proveedor elegido y sin texto de búsqueda, su opción va primero para que el combobox la muestre
export function buildSupplierDisplayOptions(
  supplierOptions: ComboboxOption[],
  selected: ComboboxOption,
  isSearching: boolean,
): ComboboxOption[] {
  return [
    ALL_SUPPLIERS_OPTION,
    ...(selected.id && !isSearching ? [selected, ...supplierOptions] : supplierOptions),
  ]
}
