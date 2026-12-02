import { describe, expect, it } from 'vitest'
import { createScanQueue, findRowIndexByCode } from './scan-queue.rules'

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

// Simula el documento: buscar en el servidor tarda y cada lectura suma o agrega fila.
function fakeDocument(onlyLastRow = false) {
  const rows: { productCode: string; quantity: number }[] = []
  let serverCalls = 0
  const process = async (code: string) => {
    const index = findRowIndexByCode(rows, code, onlyLastRow)
    if (index >= 0) {
      rows[index].quantity += 1
      return
    }
    serverCalls += 1
    await wait(20)
    rows.push({ productCode: code.toUpperCase(), quantity: 1 })
  }
  return { rows, process, serverCalls: () => serverCalls }
}

describe('createScanQueue', () => {
  it('5 lecturas rápidas del mismo código dan cantidad 5', async () => {
    const doc = fakeDocument()
    const queue = createScanQueue(doc.process)
    for (let index = 0; index < 5; index++) queue.enqueue('abc1')
    await queue.idle()
    expect(doc.rows).toEqual([{ productCode: 'ABC1', quantity: 5 }])
    expect(doc.serverCalls()).toBe(1)
  })

  it('A, A, B, A en un tipo que agrupa: A=3 y B=1', async () => {
    const doc = fakeDocument()
    const queue = createScanQueue(doc.process)
    for (const code of ['A', 'A', 'B', 'A']) queue.enqueue(code)
    await queue.idle()
    expect(doc.rows).toEqual([
      { productCode: 'A', quantity: 3 },
      { productCode: 'B', quantity: 1 },
    ])
  })

  it('A, A, B, A en un tipo que separa filas: A×2, B×1, A×1', async () => {
    const doc = fakeDocument(true)
    const queue = createScanQueue(doc.process)
    for (const code of ['A', 'A', 'B', 'A']) queue.enqueue(code)
    await queue.idle()
    expect(doc.rows).toEqual([
      { productCode: 'A', quantity: 2 },
      { productCode: 'B', quantity: 1 },
      { productCode: 'A', quantity: 1 },
    ])
  })

  it('una lectura que falla no frena las siguientes', async () => {
    const processed: string[] = []
    const queue = createScanQueue(async (code) => {
      if (code === 'MALO') throw new Error('no existe')
      processed.push(code)
    })
    for (const code of ['A', 'MALO', 'B']) queue.enqueue(code)
    await queue.idle()
    expect(processed).toEqual(['A', 'B'])
  })

  it('avisa lecturas pendientes mientras procesa y termina en 0', async () => {
    const doc = fakeDocument()
    const counts: number[] = []
    const queue = createScanQueue(doc.process, (pending) => counts.push(pending))
    queue.enqueue('A')
    queue.enqueue('A')
    await queue.idle()
    expect(Math.max(...counts)).toBeGreaterThan(0)
    expect(counts[counts.length - 1]).toBe(0)
  })
})

describe('findRowIndexByCode', () => {
  it('ignora mayúsculas y espacios', () => {
    expect(findRowIndexByCode([{ productCode: 'X1' }, { productCode: 'Ab-2' }], ' ab-2 ')).toBe(1)
    expect(findRowIndexByCode([{ productCode: 'X1' }], 'X2')).toBe(-1)
  })

  it('con onlyLastRow solo acepta la última fila', () => {
    const rows = [{ productCode: 'A' }, { productCode: 'B' }]
    expect(findRowIndexByCode(rows, 'b', true)).toBe(1)
    expect(findRowIndexByCode(rows, 'a', true)).toBe(-1)
    expect(findRowIndexByCode([], 'a', true)).toBe(-1)
  })
})
