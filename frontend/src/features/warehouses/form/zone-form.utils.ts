import type { Zone } from '../types'
import type { ZoneFormValues } from './zone-form.schema'

export function mapZoneToFormValues(zone?: Zone): ZoneFormValues {
  return {
    name: zone?.name ?? '',
    active: zone?.active ?? true,
  }
}
