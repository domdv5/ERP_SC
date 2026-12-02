import type { ReleaseFormValues } from './release-items-form.schema'

export const emptyDefaults = (): ReleaseFormValues => ({ items: [], notes: '' })
