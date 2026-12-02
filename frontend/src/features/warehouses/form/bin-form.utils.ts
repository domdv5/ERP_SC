import type { Bin } from '../types'
import type { BinFormValues } from './bin-form.schema'

export function mapBinToFormValues(bin?: Bin): BinFormValues {
  return {
    code: bin?.code ?? 1,
    active: bin?.active ?? true,
  }
}
