import { describe, expect, it } from 'vitest'
import { binFormSchema } from './bin-form.schema'
import { mapBinToFormValues } from './bin-form.utils'

const bin = {
  id: 'b1',
  zoneId: 'z1',
  code: 7,
  active: false,
  createdAt: '2026-11-01T00:00:00.000Z',
}

describe('formulario de bulto al editar', () => {
  it('no incluye active en los valores ni en lo que se envía', () => {
    const values = mapBinToFormValues(bin)
    expect(values).toEqual({ code: 7 })
    expect(binFormSchema.parse({ ...values, active: true })).not.toHaveProperty('active')
  })
})
