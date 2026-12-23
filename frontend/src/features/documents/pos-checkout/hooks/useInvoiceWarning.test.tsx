// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, renderHook } from '@testing-library/react'
import { useInvoiceWarning } from './useInvoiceWarning'

afterEach(cleanup)

function renderWarning(official: boolean) {
  const confirmSale = vi.fn().mockResolvedValue(undefined)
  const { result } = renderHook(() => useInvoiceWarning({ official, confirmSale }))
  return { result, confirmSale }
}

describe('useInvoiceWarning', () => {
  it('M1: confirma en un clic, sin aviso', () => {
    const { result, confirmSale } = renderWarning(false)
    act(() => result.current.requestConfirm())

    expect(confirmSale).toHaveBeenCalledTimes(1)
    expect(result.current.isWarningOpen).toBe(false)
  })

  it('M2: no confirma la venta hasta aceptar el aviso', async () => {
    const { result, confirmSale } = renderWarning(true)
    act(() => result.current.requestConfirm())

    expect(result.current.isWarningOpen).toBe(true)
    expect(confirmSale).not.toHaveBeenCalled()

    await act(() => result.current.acceptWarning())
    expect(confirmSale).toHaveBeenCalledTimes(1)
    expect(result.current.isWarningOpen).toBe(false)
  })

  it('M2: cancelar el aviso no confirma nada', () => {
    const { result, confirmSale } = renderWarning(true)
    act(() => result.current.requestConfirm())
    act(() => result.current.cancelWarning())

    expect(result.current.isWarningOpen).toBe(false)
    expect(confirmSale).not.toHaveBeenCalled()
  })
})
