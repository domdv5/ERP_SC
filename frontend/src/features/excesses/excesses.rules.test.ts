import { describe, expect, it } from 'vitest'
import {
  buildCreateExcessBody,
  canConfirmVoid,
  findBranchesState,
  findExcessFormError,
} from './excesses.rules'
import { NO_BRANCH } from './excesses.constants'

const valid = {
  thirdPartyId: 'tp1',
  hasBranches: true,
  branchesState: 'ready' as const,
  branchId: 'b1',
  amount: 1000,
  date: '2026-11-27',
  today: '2026-11-27',
}

describe('findBranchesState', () => {
  const loaded = { isWaiting: true, isLoading: false, isError: false, hasLoaded: true }

  it('sin cliente elegido (o proveedor) no espera sucursales', () => {
    expect(
      findBranchesState({ ...loaded, isWaiting: false, isError: true, hasLoaded: false }),
    ).toBe('ready')
  })

  it('la primera carga en curso bloquea', () => {
    expect(findBranchesState({ ...loaded, isLoading: true, hasLoaded: false })).toBe('loading')
  })

  it('si la primera carga falla, bloquea', () => {
    expect(findBranchesState({ ...loaded, isError: true, hasLoaded: false })).toBe('failed')
  })

  it('si falla un refresco con la lista ya cargada, sigue usando la lista', () => {
    expect(findBranchesState({ ...loaded, isError: true })).toBe('ready')
  })
})

describe('findExcessFormError', () => {
  it('acepta un formulario completo', () => {
    expect(findExcessFormError(valid)).toBeNull()
  })

  it('exige elegir sucursal cuando el cliente tiene sucursales', () => {
    expect(findExcessFormError({ ...valid, branchId: '' })).toBe('Selecciona una sucursal')
  })

  it('"Sin sucursal" cuenta como elección válida', () => {
    expect(findExcessFormError({ ...valid, branchId: NO_BRANCH })).toBeNull()
  })

  it('no exige sucursal si el tercero no tiene sucursales', () => {
    expect(findExcessFormError({ ...valid, hasBranches: false, branchId: '' })).toBeNull()
  })

  it('no deja registrar mientras cargan las sucursales del cliente', () => {
    expect(
      findExcessFormError({ ...valid, hasBranches: false, branchId: '', branchesState: 'loading' }),
    ).toBe('Espera a que carguen las sucursales del cliente')
  })

  it('no deja registrar si no se pudieron cargar las sucursales', () => {
    expect(
      findExcessFormError({ ...valid, hasBranches: false, branchId: '', branchesState: 'failed' }),
    ).toBe('No se pudieron cargar las sucursales del cliente. Pulsa Reintentar')
  })

  it('rechaza valor cero y fecha futura', () => {
    expect(findExcessFormError({ ...valid, amount: 0 })).not.toBeNull()
    expect(findExcessFormError({ ...valid, date: '2026-11-28' })).not.toBeNull()
  })
})

describe('buildCreateExcessBody', () => {
  it('"Sin sucursal" no manda customerBranchId', () => {
    expect(
      buildCreateExcessBody('customer', { ...valid, branchId: NO_BRANCH }, 'key-1')
        .customerBranchId,
    ).toBeUndefined()
  })

  it('un proveedor nunca manda sucursal', () => {
    expect(buildCreateExcessBody('supplier', valid, 'key-1').customerBranchId).toBeUndefined()
  })

  it('manda la clave de idempotencia recibida', () => {
    expect(buildCreateExcessBody('customer', valid, 'key-1').idempotencyKey).toBe('key-1')
  })

  it('un cliente con sucursal manda su id', () => {
    expect(buildCreateExcessBody('customer', valid, 'key-1').customerBranchId).toBe('b1')
  })
})

describe('canConfirmVoid', () => {
  it('sin motivo no confirma', () => {
    expect(canConfirmVoid('', '')).toBe(false)
  })

  it('"Otro" exige texto no vacío', () => {
    expect(canConfirmVoid('otro', '   ')).toBe(false)
    expect(canConfirmVoid('otro', 'duplicado')).toBe(true)
  })

  it('los demás motivos no piden texto', () => {
    expect(canConfirmVoid('valor_mal_digitado', '')).toBe(true)
  })
})
