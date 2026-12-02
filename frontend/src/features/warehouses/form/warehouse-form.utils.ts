import type { WarehouseListItem } from '../types'
import type { WarehouseFormValues } from './warehouse-form.schema'

export function mapWarehouseToFormValues(warehouse?: WarehouseListItem): WarehouseFormValues {
  return {
    name: warehouse?.name ?? '',
    type: warehouse?.type ?? 'warehouse',
    active: warehouse?.active ?? true,
  }
}
