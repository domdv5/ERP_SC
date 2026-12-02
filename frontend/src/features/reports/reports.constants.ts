import { keepPreviousData } from '@tanstack/react-query'

export const CHART_COLORS = {
  primary: 'var(--chart-primary)',
  primarySoft: 'var(--chart-primary-soft)',
  payable: 'var(--chart-payable)',
  warning: 'var(--chart-warning)',
  neutral: 'var(--chart-neutral)',
  grid: 'var(--chart-grid)',
  axis: 'var(--chart-axis)',
  cursor: 'var(--chart-cursor)',
} as const

export const AXIS_TICK = { fill: CHART_COLORS.axis, fontSize: 12 } as const

const STALE_TIME = 5 * 60 * 1000
const GC_TIME = 30 * 60 * 1000
export const TOP_LIMIT = 10

// Cache solo en el front: los filtros van en la key y keepPreviousData evita gráficos vacíos al cambiar de rango.
export const REPORT_QUERY_OPTIONS = {
  staleTime: STALE_TIME,
  gcTime: GC_TIME,
  placeholderData: keepPreviousData,
} as const
