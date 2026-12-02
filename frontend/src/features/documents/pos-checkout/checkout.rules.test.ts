import { describe, expect, it } from 'vitest'
import type { PaymentLine } from './types'
import {
  arePaymentsValid,
  canOfferCredit,
  getCreditAmount,
  getPaidAmount,
  hasCreditLine,
  isCreditFullSale,
  isCreditOverLimit,
  calculatePaymentDifference,
  findPriceFloorViolations,
} from './checkout.rules'

describe('findPriceFloorViolations', () => {
  const floors = new Map([
    ['p1', 1000],
    ['p2', 500],
  ])

  it('sin líneas → vacío', () => {
    expect(findPriceFloorViolations([], floors)).toEqual([])
  })

  it('precio por debajo del piso es violación', () => {
    expect(
      findPriceFloorViolations([{ productId: 'p1', code: 'A-1', unitPrice: 999 }], floors),
    ).toEqual([{ code: 'A-1', unitPrice: 999, minSalePrice: 1000 }])
  })

  it('precio igual al piso no es violación (frontera)', () => {
    expect(
      findPriceFloorViolations([{ productId: 'p1', code: 'A-1', unitPrice: 1000 }], floors),
    ).toEqual([])
  })

  it('precio por encima del piso no es violación', () => {
    expect(
      findPriceFloorViolations([{ productId: 'p1', code: 'A-1', unitPrice: 1500 }], floors),
    ).toEqual([])
  })

  it('producto sin piso en el mapa se trata como piso 0 (nunca viola)', () => {
    expect(
      findPriceFloorViolations([{ productId: 'zzz', code: 'Z', unitPrice: 0 }], floors),
    ).toEqual([])
  })

  it('mantiene solo las líneas que violan y conserva el orden', () => {
    const result = findPriceFloorViolations(
      [
        { productId: 'p1', code: 'A-1', unitPrice: 900 },
        { productId: 'p2', code: 'B-2', unitPrice: 500 },
        { productId: 'p2', code: 'B-3', unitPrice: 100 },
      ],
      floors,
    )
    expect(result).toEqual([
      { code: 'A-1', unitPrice: 900, minSalePrice: 1000 },
      { code: 'B-3', unitPrice: 100, minSalePrice: 500 },
    ])
  })
})

describe('calculatePaymentDifference', () => {
  const lines = (...amounts: (number | undefined)[]): PaymentLine[] =>
    amounts.map((amount) => ({ method: 'efectivo_almacen', amount }))

  it('sin líneas → todo el total falta', () => {
    expect(calculatePaymentDifference([], 5000)).toBe(5000)
  })

  it('sin líneas y total 0 → 0', () => {
    expect(calculatePaymentDifference([], 0)).toBe(0)
  })

  it('pago exacto → 0', () => {
    expect(calculatePaymentDifference(lines(3000, 2000), 5000)).toBe(0)
  })

  it('pago de menos → positivo (falta)', () => {
    expect(calculatePaymentDifference(lines(3000), 5000)).toBe(2000)
  })

  it('pago de más → negativo (sobra)', () => {
    expect(calculatePaymentDifference(lines(6000), 5000)).toBe(-1000)
  })

  it('monto undefined cuenta como 0', () => {
    expect(calculatePaymentDifference(lines(undefined, 1000), 5000)).toBe(4000)
  })

  it('no arrastra error de punto flotante (0.1 + 0.2)', () => {
    expect(calculatePaymentDifference(lines(0.1, 0.2), 0.3)).toBe(0)
  })

  it('redondea a centavos', () => {
    expect(calculatePaymentDifference(lines(10.004), 10)).toBe(0)
    expect(calculatePaymentDifference(lines(10.006), 10)).toBe(-0.01)
  })

  it('total con IVA 1.19 repartido en dos pagos cuadra', () => {
    expect(calculatePaymentDifference(lines(2521.01, 478.99), 3000)).toBe(0)
  })
})

describe('arePaymentsValid', () => {
  const line = (method: PaymentLine['method'], amount: number | undefined): PaymentLine => ({
    method,
    amount,
  })

  it('sin líneas es válido solo si el total es 0', () => {
    expect(arePaymentsValid([], 0)).toBe(true)
    expect(arePaymentsValid([], 100)).toBe(false)
  })

  it('una línea que cubre el total exacto es válida', () => {
    expect(arePaymentsValid([line('efectivo_almacen', 5000)], 5000)).toBe(true)
  })

  it('varias formas distintas que suman exacto son válidas', () => {
    expect(
      arePaymentsValid([line('efectivo_almacen', 3000), line('consignacion_almacen', 2000)], 5000),
    ).toBe(true)
  })

  it('pago de menos es inválido', () => {
    expect(arePaymentsValid([line('efectivo_almacen', 4999.99)], 5000)).toBe(false)
  })

  it('pago de más es inválido', () => {
    expect(arePaymentsValid([line('efectivo_almacen', 5000.01)], 5000)).toBe(false)
  })

  it('forma de pago vacía es inválida', () => {
    expect(arePaymentsValid([line('', 5000)], 5000)).toBe(false)
  })

  it('monto 0, negativo o undefined es inválido', () => {
    expect(
      arePaymentsValid([line('efectivo_almacen', 0), line('consignacion_almacen', 5000)], 5000),
    ).toBe(false)
    expect(
      arePaymentsValid([line('efectivo_almacen', -1), line('consignacion_almacen', 5001)], 5000),
    ).toBe(false)
    expect(
      arePaymentsValid(
        [line('efectivo_almacen', undefined), line('consignacion_almacen', 5000)],
        5000,
      ),
    ).toBe(false)
  })

  it('forma de pago repetida es inválida aunque sume exacto', () => {
    expect(
      arePaymentsValid([line('efectivo_almacen', 3000), line('efectivo_almacen', 2000)], 5000),
    ).toBe(false)
  })

  it('con líneas y total 0 es inválido (el monto debe ser > 0)', () => {
    expect(arePaymentsValid([line('efectivo_almacen', 0)], 0)).toBe(false)
  })

  it('suma con decimales que cuadra por centavos enteros es válida', () => {
    expect(
      arePaymentsValid([line('efectivo_almacen', 0.1), line('consignacion_almacen', 0.2)], 0.3),
    ).toBe(true)
  })
})

describe('crédito parcial del POS', () => {
  const lines: PaymentLine[] = [
    { method: 'efectivo_almacen', amount: 300000 },
    { method: 'credito', amount: 200000 },
  ]

  it('getCreditAmount y getPaidAmount separan crédito de lo pagado', () => {
    expect(getCreditAmount(lines)).toBe(200000)
    expect(getPaidAmount(lines)).toBe(300000)
    expect(getCreditAmount([{ method: 'efectivo_almacen', amount: 10 }])).toBe(0)
  })

  it('hasCreditLine detecta la línea de crédito', () => {
    expect(hasCreditLine(lines)).toBe(true)
    expect(hasCreditLine([{ method: '', amount: undefined }])).toBe(false)
  })

  it('isCreditOverLimit compara contra el cupo disponible', () => {
    expect(isCreditOverLimit(200000, 150000)).toBe(true)
    expect(isCreditOverLimit(200000, 200000)).toBe(false)
    expect(isCreditOverLimit(200000, undefined)).toBe(false)
  })

  it('isCreditFullSale: crédito igual o mayor a lo que se cobra', () => {
    expect(isCreditFullSale(500000, 500000)).toBe(true)
    expect(isCreditFullSale(200000, 500000)).toBe(false)
    expect(isCreditFullSale(0, 0)).toBe(false)
  })

  it('canOfferCredit: no en M2 ni sin cliente', () => {
    expect(canOfferCredit({ official: false, hasCustomer: true })).toBe(true)
    expect(canOfferCredit({ official: true, hasCustomer: true })).toBe(false)
    expect(canOfferCredit({ official: false, hasCustomer: false })).toBe(false)
  })

  it('arePaymentsValid acepta crédito dentro del total', () => {
    expect(arePaymentsValid(lines, 500000)).toBe(true)
  })
})
