import { z } from 'zod'

export const warehouseFormSchema = z.object({
  name: z.string().min(1, 'El nombre es requerido').max(100, 'Máximo 100 caracteres'),
  type: z.enum(['store', 'warehouse'] as const),
  active: z.boolean().optional(),
})

export type WarehouseFormValues = z.infer<typeof warehouseFormSchema>
