import type { UpdateWarehousePayload, WarehouseListItem } from '../types'
import type { WarehouseFormValues } from './warehouse-form.schema'

export function mapWarehouseToFormValues(warehouse?: WarehouseListItem): WarehouseFormValues {
  return {
    name: warehouse?.name ?? '',
    type: warehouse?.type ?? 'warehouse',
  }
}

// El tipo de una bodega no cambia después de crearla: al editar solo se envía el nombre
export function buildWarehouseUpdatePayload(values: WarehouseFormValues): UpdateWarehousePayload {
  return { name: values.name }
}
