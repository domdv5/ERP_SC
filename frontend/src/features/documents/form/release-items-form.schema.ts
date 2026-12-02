import { z } from 'zod'

const releaseRowSchema = z.object({
  documentItemId: z.string(),
  productLabel: z.string(),
  pending: z.number(),
  checked: z.boolean(),
  quantity: z.coerce.number(),
})

const baseSchema = z.object({
  items: z.array(releaseRowSchema),
  notes: z.string().max(500, 'Máximo 500 caracteres').optional(),
})

// Validación por fila a nivel de formulario (no en el schema de cada fila): cada fila compara su cantidad contra su propio pendiente.
export const releaseSchema = baseSchema.superRefine((data, ctx) => {
  const anyChecked = data.items.some((item) => item.checked)
  if (!anyChecked) {
    ctx.addIssue({
      code: 'custom',
      message: 'Selecciona al menos un ítem para liberar',
      path: ['items'],
    })
  }
  data.items.forEach((item, index) => {
    if (!item.checked) return
    if (item.quantity <= 0) {
      ctx.addIssue({
        code: 'custom',
        message: 'La cantidad debe ser mayor a 0',
        path: ['items', index, 'quantity'],
      })
    } else if (item.quantity > item.pending) {
      ctx.addIssue({
        code: 'custom',
        message: `La cantidad no puede superar la cantidad pendiente (${item.pending})`,
        path: ['items', index, 'quantity'],
      })
    }
  })
})

export type ReleaseFormValues = z.infer<typeof baseSchema>
