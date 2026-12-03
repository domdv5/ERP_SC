import { describe, expect, it } from 'vitest'
import { zoneFormSchema } from './zone-form.schema'
import { mapZoneToFormValues } from './zone-form.utils'

const zone = {
  id: 'z1',
  warehouseId: 'w1',
  name: 'Zona A',
  active: false,
  createdAt: '2026-11-01T00:00:00.000Z',
}

describe('formulario de zona al editar', () => {
  it('no incluye active en los valores ni en lo que se envía', () => {
    const values = mapZoneToFormValues(zone)
    expect(values).toEqual({ name: 'Zona A' })
    expect(zoneFormSchema.parse({ ...values, active: true })).not.toHaveProperty('active')
  })
})
