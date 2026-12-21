// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BarcodeScanInput } from './BarcodeScanInput'
import { getProductByCode } from '@/features/products'
import { toast } from 'sonner'

vi.mock('@/features/products', () => ({ getProductByCode: vi.fn() }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

type Row = { productId: string; productCode: string; quantity: number }

const product = (code: string) => ({
  id: `id-${code}`,
  code,
  description: code,
  brandId: 'brand',
  avgCost: '1000',
  lastCost: '1000',
  salePrice: 5000,
  unitOfMeasure: 'unidad',
  availableToSell: 100,
  stockByWarehouse: [],
})

let rows: Row[]

const renderScanner = () => {
  const append = vi.fn((row: Row) => rows.push({ ...row }))
  const getValues = vi.fn((path: string) => {
    if (path === 'items') return rows
    const [, index, field] = path.split('.')
    return rows[Number(index)][field as keyof Row]
  })
  const setValue = vi.fn((path: string, value: unknown) => {
    const [, index, field] = path.split('.')
    if (field === 'quantity') rows[Number(index)].quantity = value as number
  })
  render(
    <BarcodeScanInput
      docType="CM"
      append={append as never}
      getValues={getValues as never}
      setValue={setValue as never}
      onProductScanned={() => {}}
    />,
  )
  return {
    quantity: screen.getByLabelText('Cantidad') as HTMLInputElement,
    scan: screen.getByPlaceholderText('Escanear código de barras...') as HTMLInputElement,
  }
}

const typeCode = (input: HTMLInputElement, code: string) => {
  input.value = code
  fireEvent.keyDown(input, { key: 'Enter' })
}

// La pistola teclea en Cantidad: la primera letra salta al escaneo y el resto llega ahí
const scanFromQuantity = (quantity: HTMLInputElement, scan: HTMLInputElement, code: string) => {
  fireEvent.keyDown(quantity, { key: code[0] })
  expect(document.activeElement).toBe(scan)
  typeCode(scan, scan.value + code.slice(1))
}

beforeEach(() => {
  rows = []
  vi.mocked(getProductByCode).mockImplementation(async (code) => product(code) as never)
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('BarcodeScanInput con cantidad', () => {
  it('el campo arranca vacío con un 1 gris de fondo', () => {
    const { quantity } = renderScanner()
    expect(quantity.value).toBe('')
    expect(quantity.placeholder).toBe('1')
  })

  it('un producto nuevo entra con la cantidad escrita y la cantidad vuelve a 1', async () => {
    const { quantity, scan } = renderScanner()
    fireEvent.change(quantity, { target: { value: '12' } })
    typeCode(scan, 'EB685911')
    await waitFor(() => expect(rows).toHaveLength(1))
    expect(rows[0].quantity).toBe(12)
    expect(quantity.value).toBe('')
  })

  it('un producto que ya está en la lista suma la cantidad escrita', async () => {
    const { quantity, scan } = renderScanner()
    typeCode(scan, 'EB685911')
    await waitFor(() => expect(rows).toHaveLength(1))
    fireEvent.change(quantity, { target: { value: '12' } })
    typeCode(scan, 'EB685911')
    await waitFor(() => expect(rows[0].quantity).toBe(13))
    expect(rows).toHaveLength(1)
  })

  it('lecturas seguidas usan cada una la cantidad escrita al leerla', async () => {
    const { quantity, scan } = renderScanner()
    fireEvent.change(quantity, { target: { value: '5' } })
    typeCode(scan, 'AAA1')
    typeCode(scan, 'BBB2')
    await waitFor(() => expect(rows).toHaveLength(2))
    expect(rows.map((row) => row.quantity)).toEqual([5, 1])
  })

  it('el foco arranca en Cantidad y vuelve ahí después de cada lectura', async () => {
    const { quantity, scan } = renderScanner()
    expect(document.activeElement).toBe(quantity)
    typeCode(scan, 'EB685911')
    await waitFor(() => expect(rows).toHaveLength(1))
    expect(document.activeElement).toBe(quantity)
  })

  it('pistolear en Cantidad sin digitar nada entra con 1', async () => {
    const { quantity, scan } = renderScanner()
    scanFromQuantity(quantity, scan, 'EB685911')
    await waitFor(() => expect(rows).toHaveLength(1))
    expect(rows[0]).toMatchObject({ productCode: 'EB685911', quantity: 1 })
  })

  it('digitar 12 y pistolear sin Enter entra con 12: desde la primera letra es el código', async () => {
    const { quantity, scan } = renderScanner()
    fireEvent.change(quantity, { target: { value: '12' } })
    scanFromQuantity(quantity, scan, 'EB685911')
    await waitFor(() => expect(rows).toHaveLength(1))
    expect(rows[0]).toMatchObject({ productCode: 'EB685911', quantity: 12 })
    expect(quantity.value).toBe('')
  })

  it('atajos con Ctrl y signos como el punto no saltan al escaneo', () => {
    const { quantity, scan } = renderScanner()
    fireEvent.keyDown(quantity, { key: 'v', ctrlKey: true })
    fireEvent.keyDown(quantity, { key: '.' })
    expect(document.activeElement).toBe(quantity)
    expect(scan.value).toBe('')
  })

  it('una cantidad fuera de rango no agrega nada y avisa', async () => {
    const { quantity, scan } = renderScanner()
    fireEvent.change(quantity, { target: { value: '12000' } })
    scanFromQuantity(quantity, scan, 'EB685911')
    expect(toast.error).toHaveBeenCalledWith('Cantidad no válida')
    expect(quantity.value).toBe('')
    expect(rows).toHaveLength(0)
    expect(getProductByCode).not.toHaveBeenCalled()
  })
})
