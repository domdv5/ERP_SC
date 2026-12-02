export type {
  Bin,
  BinWithStock,
  WarehouseDetail,
  WarehouseListItem,
  WarehouseRecord,
  WarehouseType,
  Zone,
  ZoneWithBins,
} from '@contracts/warehouses'

import type { Bin, WarehouseType, Zone } from '@contracts/warehouses'

export interface CreateWarehousePayload {
  name: string
  type: WarehouseType
}

export interface UpdateWarehousePayload {
  name?: string
  type?: WarehouseType
  active?: boolean
}

export interface CreateZonePayload {
  name: string
}
export interface UpdateZonePayload {
  name?: string
  active?: boolean
}

export interface CreateBinPayload {
  code: number
}
export interface UpdateBinPayload {
  code?: number
  active?: boolean
}

export type SelectionKind = 'warehouse' | 'zone' | 'bin'

export interface Selection {
  kind: SelectionKind
  warehouseId: string
  zoneId?: string
  binId?: string
}

export type ZoneModalState =
  { mode: 'create'; warehouseId: string } | { mode: 'edit'; warehouseId: string; zone: Zone }

export type BinModalState = { mode: 'create'; zone: Zone } | { mode: 'edit'; zone: Zone; bin: Bin }

export interface GetWarehousesParams {
  active?: boolean
}
