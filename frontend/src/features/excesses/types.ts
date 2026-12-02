import type { ExcessPartyType, ExcessStatus } from '@contracts/excesses'

export type StatusFilter = ExcessStatus | ''

export interface GetExcessesParams {
  partyType: ExcessPartyType
  search?: string
  status?: ExcessStatus
  page?: number
  limit?: number
}

// Proveedores y clientes sin elegir quedan 'ready': no hay sucursales que esperar
export type BranchesState = 'ready' | 'loading' | 'failed'
