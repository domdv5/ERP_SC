import { describe, expect, it } from 'vitest'
import type { DocumentDetail, DocumentDetailItem, DocumentType } from '../types'
import {
  calculateCreditsApplied,
  calculateItemsTotal,
  calculateNetPaid,
  calculateTaxTotal,
  getFooterSkipColumns,
  getInvoiceRefreshInterval,
  getItemTableColumns,
  getReservationState,
} from './document-detail.rules'

function buildItem(overrides: Partial<DocumentDetailItem> = {}): DocumentDetailItem {
  return {
    quantity: 2,
    unitPrice: '50000',
    unitCost: '20000',
    subtotal: '40000',
    product: { avgCost: '16000' },
    ...overrides,
  } as DocumentDetailItem
}

type Conversion = NonNullable<DocumentDetail['pv']>['conversion']

function buildReservation(
  type: DocumentType,
  status: DocumentDetail['status'],
  conversion: Conversion | null,
): DocumentDetail {
  return {
    type,
    status,
    createdAt: '2026-12-01T10:00:00.000Z',
    pv: conversion ? { conversion } : null,
  } as DocumentDetail
}

const ALL_TYPES: DocumentType[] = [
  'CM',
  'CMO',
  'DVC',
  'RMDVC',
  'PE',
  'EAI',
  'SAJ',
  'T',
  'PV',
  'REM',
  'POS',
  'POSO',
  'COT',
  'DVV',
]

describe('calculateItemsTotal', () => {
  it('suma los subtotales como números aunque lleguen como texto', () => {
    const items = [buildItem({ subtotal: '40000' }), buildItem({ subtotal: '9900' })]
    expect(calculateItemsTotal(items, 'CM')).toBe(49900)
  })

  it('en traslados suma cantidad por costo promedio de cada línea', () => {
    const items = [buildItem({ quantity: 1 }), buildItem({ quantity: 2 })]
    expect(calculateItemsTotal(items, 'T')).toBe(48000)
  })

  it('sin ítems da 0', () => {
    expect(calculateItemsTotal([], 'POS')).toBe(0)
  })
})

describe('calculateCreditsApplied', () => {
  it('suma los montos de saldo a favor aplicados', () => {
    expect(calculateCreditsApplied([{ amount: '49900' }, { amount: '10000' }])).toBe(59900)
  })

  it('sin saldo aplicado da 0', () => {
    expect(calculateCreditsApplied([])).toBe(0)
    expect(calculateCreditsApplied(undefined)).toBe(0)
  })
})

describe('calculateNetPaid', () => {
  it('resta el saldo aplicado al total', () => {
    expect(calculateNetPaid(100000, 59900)).toBe(40100)
  })

  it('nunca baja de 0 aunque el saldo supere el total', () => {
    expect(calculateNetPaid(50000, 60000)).toBe(0)
  })
})

describe('calculateTaxTotal', () => {
  it('solo CMO y POSO muestran IVA', () => {
    expect(calculateTaxTotal('CMO', 19000)).toBe(19000)
    expect(calculateTaxTotal('POSO', '7980')).toBe(7980)
  })

  it('los demás tipos dan 0 aunque traigan un valor', () => {
    expect(calculateTaxTotal('CM', 19000)).toBe(0)
    expect(calculateTaxTotal('POS', 19000)).toBe(0)
  })

  it('sin IVA guardado da 0', () => {
    expect(calculateTaxTotal('CMO', null)).toBe(0)
  })
})

describe('getItemTableColumns', () => {
  const hasColumn = (type: DocumentType, column: string) =>
    getItemTableColumns(type).includes(column)

  it('solo traslados agregan la columna de observaciones', () => {
    for (const type of ALL_TYPES) {
      expect(hasColumn(type, 'Observaciones')).toBe(type === 'T')
    }
  })

  it('solo preventas y remisiones agregan liberado, convertido y pendiente', () => {
    for (const type of ALL_TYPES) {
      const isReservation = type === 'PV' || type === 'REM'
      expect(hasColumn(type, 'Liberado')).toBe(isReservation)
      expect(hasColumn(type, 'Convertido')).toBe(isReservation)
      expect(hasColumn(type, 'Pendiente')).toBe(isReservation)
    }
  })

  it('solo CMO y POSO agregan la columna de IVA', () => {
    for (const type of ALL_TYPES) {
      const hasTax = getItemTableColumns(type).some((column) => column.startsWith('IVA'))
      expect(hasTax).toBe(type === 'CMO' || type === 'POSO')
    }
  })

  it('los tipos a precio de venta muestran precio; el resto, costo', () => {
    const priceTypes: DocumentType[] = ['PV', 'REM', 'DVV', 'POS', 'COT', 'POSO']
    for (const type of ALL_TYPES) {
      expect(hasColumn(type, 'Precio unit.')).toBe(priceTypes.includes(type))
      expect(hasColumn(type, 'Costo unit.')).toBe(!priceTypes.includes(type))
    }
  })
})

describe('getFooterSkipColumns', () => {
  it('deja el Total justo bajo la columna de costo o precio en todos los tipos', () => {
    for (const type of ALL_TYPES) {
      const costColumnIndex = getItemTableColumns(type).findIndex(
        (column) => column === 'Precio unit.' || column === 'Costo unit.',
      )
      expect(getFooterSkipColumns(type)).toBe(costColumnIndex)
    }
  })
})

describe('getReservationState', () => {
  const derivedSale = (status: 'draft' | 'confirmed' | 'voided') => ({
    id: 'sale-1',
    type: 'POS' as const,
    number: '000083',
    status,
  })

  it('una venta derivada vigente se informa para ocultar anular y convertir', () => {
    const doc = buildReservation('PV', 'confirmed', {
      status: 'converted',
      documents: [derivedSale('confirmed')],
    })
    expect(getReservationState(doc).activeDerivedSale?.id).toBe('sale-1')
  })

  it('una venta derivada anulada no cuenta como vigente', () => {
    const doc = buildReservation('REM', 'confirmed', {
      status: 'converted',
      documents: [derivedSale('voided')],
    })
    expect(getReservationState(doc).activeDerivedSale).toBeUndefined()
  })

  it('la antigüedad solo aparece en una reserva confirmada sin conversión', () => {
    const open = { status: 'none' as const, documents: [] }
    expect(getReservationState(buildReservation('PV', 'confirmed', open)).ageLabel).not.toBeNull()
    expect(getReservationState(buildReservation('PV', 'draft', open)).ageLabel).toBeNull()
    expect(
      getReservationState(buildReservation('PV', 'confirmed', { status: 'pending', documents: [] }))
        .ageLabel,
    ).toBeNull()
  })

  it('fuera de preventas y remisiones no hay estado de reserva', () => {
    const doc = buildReservation('POS', 'confirmed', {
      status: 'converted',
      documents: [derivedSale('confirmed')],
    })
    expect(getReservationState(doc)).toEqual({
      conversionBadge: null,
      activeDerivedSale: undefined,
      ageLabel: null,
    })
  })

  it('el chip de conversión solo aparece cuando hay conversión', () => {
    const pending = buildReservation('PV', 'confirmed', { status: 'pending', documents: [] })
    const none = buildReservation('PV', 'confirmed', { status: 'none', documents: [] })
    expect(getReservationState(pending).conversionBadge).not.toBeNull()
    expect(getReservationState(none).conversionBadge).toBeNull()
  })
})

describe('getInvoiceRefreshInterval', () => {
  it('en proceso: cada 5 segundos durante los primeros 2 minutos', () => {
    expect(getInvoiceRefreshInterval('in_process', 0)).toBe(5_000)
    expect(getInvoiceRefreshInterval('in_process', 120_000)).toBe(5_000)
  })

  it('en proceso por más de 2 minutos: cada 30 segundos', () => {
    expect(getInvoiceRefreshInterval('in_process', 120_001)).toBe(30_000)
  })

  it.each(['accepted', 'rejected', 'needs_review', undefined] as const)(
    'con estado %s no consulta',
    (state) => {
      expect(getInvoiceRefreshInterval(state, 0)).toBe(false)
      expect(getInvoiceRefreshInterval(state, 120_001)).toBe(false)
    },
  )
})
