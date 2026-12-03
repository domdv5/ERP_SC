import { z } from 'zod'

export const productFormSchema = z
  .object({
    code: z.string().min(1, 'Requerido').max(15, 'Máximo 15 caracteres'),
    legacyCode: z.string().max(15, 'Máximo 15 caracteres').optional().or(z.literal('')),
    description: z.string().min(1, 'Requerido').max(300, 'Máximo 300 caracteres'),
    brandId: z.string().min(1, 'Selecciona una marca'),
    genderId: z.string().min(1, 'Selecciona un género'),
    categoryId: z.string().min(1, 'Selecciona una categoría'),
    // El input con separador de miles devuelve número o undefined (vacío). Sin forzar
    // conversión, el campo vacío da el mensaje "Requerido" en vez de convertirse en NaN.
    salePrice: z
      .number({ error: 'Requerido' })
      .int('Debe ser un número entero')
      .positive('Debe ser positivo'),
    minSalePrice: z
      .number({ error: 'Requerido' })
      .int('Debe ser un número entero')
      .min(0, 'No puede ser negativo'),
    unitOfMeasure: z.enum(['unidad', 'docena']),
  })
  .refine(
    (values) =>
      values.minSalePrice == null ||
      values.salePrice == null ||
      values.minSalePrice <= values.salePrice,
    {
      message: 'El precio mínimo no puede superar el precio de venta',
      path: ['minSalePrice'],
    },
  )

export type ProductFormValues = z.infer<typeof productFormSchema>
