import { api } from '@/lib/api'
import type { ApiResponse } from '@/lib/api'
import type {
  AppUser,
  CreateUserPayload,
  GetUsersParams,
  Role,
  UpdateUserPayload,
  UsersMeta,
} from './types'

export async function getUsers(
  params?: GetUsersParams,
): Promise<{ items: AppUser[]; meta: UsersMeta }> {
  const res = await api.get<ApiResponse<{ items: AppUser[]; meta: UsersMeta }>>('/auth', { params })
  return res.data.data
}

export async function getRoles(): Promise<Role[]> {
  const res = await api.get<ApiResponse<Role[]>>('/auth/roles')
  return res.data.data
}

export async function createUser(payload: CreateUserPayload): Promise<AppUser> {
  const res = await api.post<ApiResponse<AppUser>>('/auth', payload)
  return res.data.data
}

export async function updateUser(id: string, payload: UpdateUserPayload): Promise<AppUser> {
  const res = await api.patch<ApiResponse<AppUser>>(`/auth/${id}`, payload)
  return res.data.data
}
