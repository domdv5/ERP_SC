import { z } from 'zod'
import { isValidPassword, PASSWORD_RULE_MESSAGE } from '@/lib/password-rule'

export const createUserSchema = z
  .object({
    name: z.string().min(1, 'El nombre es requerido').max(100, 'Máximo 100 caracteres'),
    username: z.string().min(3, 'Mínimo 3 caracteres').max(50, 'Máximo 50 caracteres'),
    password: z.string().refine(isValidPassword, PASSWORD_RULE_MESSAGE),
    confirmPassword: z.string().min(1, 'Confirma la contraseña'),
    roleIds: z.array(z.string()).min(1, 'Selecciona al menos un rol'),
    active: z.boolean().optional(),
  })
  .superRefine((values, ctx) => {
    if (values.password !== values.confirmPassword) {
      ctx.addIssue({
        code: 'custom',
        path: ['confirmPassword'],
        message: 'Las contraseñas no coinciden',
      })
    }
  })

export const editUserSchema = z
  .object({
    name: z.string().min(1, 'El nombre es requerido').max(100, 'Máximo 100 caracteres'),
    username: z.string().min(3, 'Mínimo 3 caracteres').max(50, 'Máximo 50 caracteres'),
    password: z
      .string()
      .refine((value) => value === '' || isValidPassword(value), PASSWORD_RULE_MESSAGE)
      .optional(),
    confirmPassword: z.string().optional().or(z.literal('')),
    roleIds: z.array(z.string()).min(1, 'Selecciona al menos un rol'),
    active: z.boolean().optional(),
  })
  .superRefine((values, ctx) => {
    if (values.password && values.password !== values.confirmPassword) {
      ctx.addIssue({
        code: 'custom',
        path: ['confirmPassword'],
        message: 'Las contraseñas no coinciden',
      })
    }
  })

export type CreateUserFormValues = z.infer<typeof createUserSchema>
export type EditUserFormValues = z.infer<typeof editUserSchema>
export type UserFormValues = CreateUserFormValues | EditUserFormValues
