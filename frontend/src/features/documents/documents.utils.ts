import {
  DOCUMENT_CREDIT_STATUS_BADGE,
  CREDIT_USABLE_IN_OPTIONS,
  DVV_REFUND_METHOD_OPTIONS,
  PAYMENT_METHOD_OPTIONS,
} from './documents.constants'
import type { MissingStockItem } from './types'

export const creditUsableInLabelFor = (value: string) =>
  CREDIT_USABLE_IN_OPTIONS.find((option) => option.value === value)?.label ?? value

export const refundMethodLabelFor = (method: string) =>
  DVV_REFUND_METHOD_OPTIONS.find((option) => option.value === method)?.label ?? method

export const paymentMethodLabelFor = (method: string) =>
  PAYMENT_METHOD_OPTIONS.find((option) => option.value === method)?.label ?? method

export const creditStatusBadgeFor = (status: string) =>
  DOCUMENT_CREDIT_STATUS_BADGE[status] ?? {
    label: status,
    className: 'bg-gray-100 text-gray-600 dark:bg-gray-500/20 dark:text-gray-400',
  }

// Con responseType file, un error también llega como archivo (no JSON); hay que leerlo como texto y parsearlo a mano.
export async function extractPrintErrorMessage(error: unknown): Promise<string | undefined> {
  const data = (error as { response?: { data?: unknown } })?.response?.data
  if (data instanceof Blob) {
    try {
      const parsed = JSON.parse(await data.text()) as { message?: string }
      return parsed.message
    } catch {
      return undefined
    }
  }
  return (data as { message?: string } | undefined)?.message
}

export function parseMissingStockError(error: unknown): MissingStockItem[] | null {
  const data = (error as { response?: { data?: unknown } })?.response?.data
  if (typeof data !== 'object' || data === null) return null
  const missingStock = (data as { missingStock?: unknown }).missingStock
  return Array.isArray(missingStock) ? (missingStock as MissingStockItem[]) : null
}
