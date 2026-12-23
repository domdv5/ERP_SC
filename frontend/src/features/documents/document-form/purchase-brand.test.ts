import { describe, expect, it } from 'vitest'
import { buildDocumentPayload } from './build-document-payload.rules'
import { documentFormSchema, type DocumentFormValues } from './document-form.schema'

const makeValues = (overrides: Partial<DocumentFormValues> = {}): DocumentFormValues => ({
  type: 'CM',
  date: '2026-12-23',
  thirdPartyId: 'supplier-1',
  receiverId: 'receiver-1',
  brandId: 'brand-1',
  items: [{ productId: 'p1', productCode: 'A', productDesc: 'Camisa', quantity: 1, unitCost: 10 }],
  ...overrides,
})

const options = { needsCustomer: false, hasBranches: false, isEditing: false }

describe('marca de la compra', () => {
  it('la compra sin marca no pasa la validación', () => {
    const result = documentFormSchema.safeParse(makeValues({ brandId: undefined }))

    expect(result.success).toBe(false)
    expect(result.error?.issues.map((issue) => issue.path.join('.'))).toEqual(['brandId'])
  })

  it('la compra con marca pasa y la manda al backend', () => {
    expect(documentFormSchema.safeParse(makeValues()).success).toBe(true)
    expect(buildDocumentPayload(makeValues(), options).brandId).toBe('brand-1')
  })

  it('la devolución en compra no exige marca ni la manda', () => {
    const values = makeValues({ type: 'DVC' })

    expect(documentFormSchema.safeParse({ ...values, brandId: undefined }).success).toBe(true)
    expect(buildDocumentPayload(values, options).brandId).toBeUndefined()
  })
})
