import type { InventoryCaseCause, InventoryCaseStatus, StatusFilter } from './types'

// Record exige listar todas las causas del contrato: si el backend agrega una, no compila hasta sumarla aquí.
export const CAUSE_LABELS: Record<InventoryCaseCause, string> = {
  venta_otro_producto: 'Venta facturada con otro producto',
  traslado_mal_registrado: 'Traslado no registrado o mal registrado',
  compra_mal_digitada: 'Compra mal digitada',
  devolucion_no_registrada: 'Devolución no registrada',
  error_conteo: 'Error en conteo',
  perdida_faltante: 'Pérdida o faltante',
  otro: 'Otro',
  ajuste_anulado: 'Ajuste anulado',
}

// Orden del select de cierre; 'ajuste_anulado' solo lo pone el sistema, por eso no entra.
export const CLOSABLE_CAUSES = [
  'venta_otro_producto',
  'traslado_mal_registrado',
  'compra_mal_digitada',
  'devolucion_no_registrada',
  'error_conteo',
  'perdida_faltante',
  'otro',
] as const satisfies readonly Exclude<InventoryCaseCause, 'ajuste_anulado'>[]

export const CLOSABLE_CAUSE_OPTIONS = CLOSABLE_CAUSES.map((value) => ({
  value,
  label: CAUSE_LABELS[value],
}))

export const JUSTIFICATION_MAX_LENGTH = 1000
export const OVERDUE_DAYS = 7

export const MOVEMENT_LABELS: Record<string, string> = {
  purchase: 'Compra',
  sale: 'Venta',
  return: 'Devolución',
  adjustment: 'Ajuste',
  initial_stock: 'Stock inicial',
  void: 'Anulación',
  production: 'Producción',
}

export const STATUS_PILL: Record<InventoryCaseStatus, { label: string; className: string }> = {
  open: {
    label: 'Abierto',
    className: 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-400',
  },
  closed: {
    label: 'Cerrado',
    className: 'bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-400',
  },
}

export const INVENTORY_CASES_STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'open', label: 'Abiertos' },
  { value: 'closed', label: 'Cerrados' },
  { value: 'all', label: 'Todos' },
]

export const INVENTORY_CASES_TABLE_COLUMNS = [
  'N° caso',
  'Fecha ajuste',
  'Código',
  'Producto',
  'Marca',
  'Bodega',
  'Stock sistema',
  'Documento',
  'Ajustó',
  'Fecha cierre',
  'Días abierto',
  'Estado',
]

export const CASE_MOVEMENTS_TABLE_COLUMNS = [
  'Fecha',
  'Documento',
  'Tipo',
  'Cant.',
  'Stock',
  'Usuario',
]

export const INVENTORY_CASES_REPORT_TABLE_COLUMNS = [
  'Producto',
  'Casos',
  'Unidades',
  'Costo aprox.',
  'Causa principal',
]
