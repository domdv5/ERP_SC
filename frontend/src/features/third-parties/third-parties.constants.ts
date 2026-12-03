import type { ThirdPartyRole, ThirdPartyRoleFlags, WithholdingAgentType, TaxRegime } from './types'

export const WITHHOLDING_AGENT_TYPE_OPTIONS: { value: WithholdingAgentType; label: string }[] = [
  { value: 'ninguno', label: 'Ninguno' },
  { value: 'gran_contribuyente', label: 'Gran Contribuyente' },
  { value: 'autorretenedor_renta', label: 'Autorretenedor de renta' },
  { value: 'agente_retencion_iva', label: 'Agente de retención de IVA' },
]

export const TAX_REGIME_OPTIONS: { value: TaxRegime; label: string }[] = [
  { value: 'ordinario', label: 'Régimen Ordinario' },
  { value: 'rst', label: 'Régimen Simple de Tributación (RST)' },
  { value: 'no_aplica', label: 'No aplica' },
]

export const IVA_RESPONSIBLE_OPTIONS: { value: string; label: string }[] = [
  { value: 'true', label: 'Sí' },
  { value: 'false', label: 'No' },
]

export const DOCUMENT_TYPES = ['CC', 'NIT', 'CE', 'PAS', 'TI', 'RC'] as const

export const DOCUMENT_LABELS: Record<string, string> = {
  CC: 'Cédula de Ciudadanía',
  NIT: 'NIT',
  CE: 'Cédula Extranjera',
  PAS: 'Pasaporte',
  TI: 'Tarjeta de Identidad',
  RC: 'Registro Civil',
}

export const EMPTY_BRANCH = { name: '', address: '', cityCode: '', cityLabel: '', phone: '' }

export const ROLE_BADGES = [
  {
    key: 'isCustomer',
    label: 'Cliente',
    color: 'bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-400',
  },
  {
    key: 'isSupplier',
    label: 'Proveedor',
    color: 'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-400',
  },
  {
    key: 'isSeller',
    label: 'Vendedor',
    color: 'bg-purple-100 text-purple-700 dark:bg-purple-500/20 dark:text-purple-400',
  },
  {
    key: 'isReceiver',
    label: 'Recibe mercancía',
    color: 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-400',
  },
]

export const ROLE_FLAGS: ReadonlyArray<[ThirdPartyRole, keyof ThirdPartyRoleFlags]> = [
  ['customer', 'isCustomer'],
  ['supplier', 'isSupplier'],
  ['seller', 'isSeller'],
  ['receiver', 'isReceiver'],
]
