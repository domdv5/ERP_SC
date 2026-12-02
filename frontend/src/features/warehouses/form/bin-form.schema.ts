import { z } from 'zod'

export const binFormSchema = z.object({
  code: z.coerce.number().int('Debe ser un número entero').positive('Debe ser un número positivo'),
  active: z.boolean().optional(),
})

export type BinFormValues = z.infer<typeof binFormSchema>
