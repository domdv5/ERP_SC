import { useQuery } from '@tanstack/react-query'
import {
  getInventoryReport,
  getRotationReport,
  getAccountsReport,
  getSalesBySellerReport,
} from '../api'
import { REPORT_QUERY_OPTIONS, TOP_LIMIT } from '../reports.constants'
import type { ReportRangeParams } from '../types'

export function useInventoryReport() {
  return useQuery({
    queryKey: ['reports', 'inventory'],
    queryFn: getInventoryReport,
    ...REPORT_QUERY_OPTIONS,
  })
}

export function useRotationReport({ from, to }: ReportRangeParams, warehouseId: string | null) {
  return useQuery({
    queryKey: ['reports', 'rotation', from, to, warehouseId ?? 'all', TOP_LIMIT],
    queryFn: () =>
      getRotationReport({ from, to, limit: TOP_LIMIT, ...(warehouseId && { warehouseId }) }),
    ...REPORT_QUERY_OPTIONS,
  })
}

export function useAccountsReport() {
  return useQuery({
    queryKey: ['reports', 'accounts', TOP_LIMIT],
    queryFn: () => getAccountsReport(TOP_LIMIT),
    ...REPORT_QUERY_OPTIONS,
  })
}

export function useSalesBySellerReport({ from, to }: ReportRangeParams) {
  return useQuery({
    queryKey: ['reports', 'sales-by-seller', from, to],
    queryFn: () => getSalesBySellerReport({ from, to }),
    ...REPORT_QUERY_OPTIONS,
  })
}
