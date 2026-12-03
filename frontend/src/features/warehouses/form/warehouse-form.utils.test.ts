import { describe, expect, it } from 'vitest'
import { warehouseFormSchema } from './warehouse-form.schema'
import { buildWarehouseUpdatePayload, mapWarehouseToFormValues } from './warehouse-form.utils'

const warehouse = {
  id: 'w1',
  name: 'Principal',
  type: 'warehouse' as const,
  active: false,
  createdAt: '2026-11-01T00:00:00.000Z',
  _count: { zones: 2 },
}

describe('formulario de bodega al editar', () => {
  it('no incluye active en los valores ni en lo que se envía', () => {
    const values = mapWarehouseToFormValues(warehouse)
    expect(values).toEqual({ name: 'Principal', type: 'warehouse' })
    expect(warehouseFormSchema.parse({ ...values, active: true })).not.toHaveProperty('active')
  })
})

describe('payload de edición de bodega', () => {
  it('solo envía el nombre, nunca el tipo', () => {
    expect(buildWarehouseUpdatePayload({ name: 'Nueva', type: 'store' })).toEqual({ name: 'Nueva' })
  })
})
