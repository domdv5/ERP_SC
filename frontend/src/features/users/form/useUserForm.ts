import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { getRoles } from '../api'
import type { AppUser } from '../types'
import { createUserSchema, editUserSchema } from './user-form.schema'
import type { EditUserFormValues, UserFormValues } from './user-form.schema'
import { mapUserToFormValues } from './user-form.utils'

interface UseUserFormOptions {
  open: boolean
  onSubmit: (data: UserFormValues) => void
  defaultValues?: AppUser
}

export function useUserForm({ open, onSubmit, defaultValues }: UseUserFormOptions) {
  const isEdit = !!defaultValues
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const { data: roles = [], isLoading: loadingRoles } = useQuery({
    queryKey: ['roles'],
    queryFn: getRoles,
    staleTime: 5 * 60 * 1000,
    enabled: open,
  })

  const schema = isEdit ? editUserSchema : createUserSchema

  const { register, handleSubmit, reset, control, watch } = useForm<UserFormValues>({
    resolver: zodResolver(schema) as never,
    defaultValues: {
      name: '',
      username: '',
      password: '',
      roleIds: [],
      active: true,
    },
  })

  const passwordValue = watch('password') ?? ''

  useEffect(() => {
    if (open) {
      reset(mapUserToFormValues(defaultValues))
      setShowPassword(false)
    }
  }, [open, defaultValues, reset])

  const handleFormSubmit = (data: UserFormValues) => {
    // Quita confirmPassword y la contraseña vacía antes de enviar
    const { confirmPassword: _confirm, ...rest } = data as EditUserFormValues & {
      confirmPassword?: string
    }
    void _confirm
    if (isEdit && !rest.password) {
      const { password: _pw, ...withoutPw } = rest
      void _pw
      onSubmit(withoutPw as UserFormValues)
      return
    }
    onSubmit(rest as UserFormValues)
  }

  return {
    isEdit,
    showPassword,
    setShowPassword,
    showConfirmPassword,
    setShowConfirmPassword,
    roles,
    loadingRoles,
    register,
    handleSubmit,
    control,
    passwordValue,
    handleFormSubmit,
  }
}
