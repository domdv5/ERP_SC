import type { UserFormValues } from './form/user-form.schema'

export interface UserRole {
  id: string
  name: string
  description: string | null
}

export interface AppUser {
  id: string
  name: string
  username: string
  active: boolean
  createdAt: string
  userRoles: { role: UserRole }[]
}

export interface Role {
  id: string
  name: string
  description: string | null
  rolePermissions: { permission: { id: string; code: string; module: string } }[]
}

export interface CreateUserPayload {
  name: string
  username: string
  password: string
  roleIds: string[]
  active?: boolean
}

export interface UpdateUserPayload {
  name?: string
  username?: string
  password?: string
  roleIds?: string[]
  active?: boolean
}

export interface GetUsersParams {
  page?: number
  limit?: number
  search?: string
  roleId?: string
  // Sin default en el backend: omitido trae activos e inactivos.
  active?: boolean
}

export interface UsersMeta {
  total: number
  page: number
  limit: number
  totalPages: number
  // Los conteos se calculan sobre el filtro aplicado, no sobre el total global.
  activeCount: number
  adminCount: number
}

export interface UseUserFormOptions {
  open: boolean
  onSubmit: (data: UserFormValues) => void
  defaultValues?: AppUser
}
