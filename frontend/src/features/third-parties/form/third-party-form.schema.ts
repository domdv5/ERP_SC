import { z } from 'zod'

const branchSchema = z.object({
  id: z.string().optional(),
  name: z.string(),
  address: z.string().optional(),
  cityCode: z.string().optional(),
  cityLabel: z.string().optional(),
  phone: z.string().optional(),
})

export const thirdPartyFormSchema = z
  .object({
    name: z.string().optional(),
    personType: z.enum(['natural', 'juridica']),
    documentType: z.enum(['CC', 'NIT', 'CE', 'PAS', 'TI', 'RC']),
    documentNumber: z.string().min(1, 'Requerido'),
    firstName: z.string().optional(),
    lastName: z.string().optional(),
    email: z.string().email('Email inválido').optional().or(z.literal('')),
    phone: z.string().optional(),
    address: z.string().optional(),
    cityCode: z.string().optional(),
    ivaResponsible: z.string().optional(),
    withholdingAgentType: z.string().optional(),
    taxRegime: z.string().optional(),
    isSeller: z.boolean().optional(),
    isReceiver: z.boolean().optional(),
    isCustomer: z.boolean().optional(),
    isSupplier: z.boolean().optional(),
    creditLimit: z.coerce.number().min(0, 'No puede ser negativo').optional(),
    discount: z.coerce.number().min(0).max(100).optional(),
    internalNumber: z.coerce.number().int().min(1, 'Debe ser mayor a 0').optional(),
    discountNotes: z.string().max(500, 'Máximo 500 caracteres').optional(),
    brands: z.array(z.string()).optional(),
    branches: z.array(branchSchema).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.personType === 'natural') {
      if (!data.firstName?.trim())
        ctx.addIssue({
          code: 'custom',
          path: ['firstName'],
          message: 'Requerido para persona natural',
        })
      if (!data.lastName?.trim())
        ctx.addIssue({
          code: 'custom',
          path: ['lastName'],
          message: 'Requerido para persona natural',
        })
    }
    if (data.personType === 'juridica') {
      if (!data.name?.trim())
        ctx.addIssue({
          code: 'custom',
          path: ['name'],
          message: 'Requerido',
        })
      if (data.documentType !== 'NIT')
        ctx.addIssue({
          code: 'custom',
          path: ['documentType'],
          message: 'Persona jurídica debe usar NIT como tipo de documento',
        })
    }
    if (data.isSupplier) {
      if (!data.internalNumber)
        ctx.addIssue({
          code: 'custom',
          path: ['internalNumber'],
          message: 'Requerido para proveedor',
        })
      if (!data.brands?.length)
        ctx.addIssue({ code: 'custom', path: ['brands'], message: 'Agrega al menos una marca' })
    }
    if (!data.isCustomer && !data.isSupplier && !data.isSeller && !data.isReceiver) {
      ctx.addIssue({
        code: 'custom',
        path: ['isCustomer'],
        message: 'Selecciona al menos un rol: cliente, proveedor, vendedor o recibe mercancía',
      })
    }
  })

export type ThirdPartyFormValues = z.infer<typeof thirdPartyFormSchema>
