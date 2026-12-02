import type { CreditsTab } from './types'

export const USABLE_IN_LABEL = {
  facturacion: 'Facturación',
  administracion: 'Administración',
} as const

export const TAB_LABEL: Record<CreditsTab, string> = {
  clientes: 'Clientes',
  proveedores: 'Proveedores',
}

export const CREDITS_TABLE_COLUMNS = ['Tercero', 'Documento', 'Saldos', 'Total disponible']
