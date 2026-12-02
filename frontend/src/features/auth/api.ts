import { jwtDecode } from 'jwt-decode'
import { api } from '@/lib/api'
import type { ApiResponse } from '@/lib/api'
import type { JwtPayload, User } from '@/lib/session'
import type { LoginResponse, LoginResult } from './types'

export async function login(username: string, password: string): Promise<LoginResult> {
  const response = await api.post<ApiResponse<LoginResponse>>('/auth/login', { username, password })
  return toLoginResult(response.data.data.access_token)
}

function toLoginResult(token: string): LoginResult {
  const payload = jwtDecode<JwtPayload>(token)

  const user: User = {
    id: payload.sub,
    name: payload.name,
    username: payload.username,
    permissions: payload.permissions,
    roles: payload.roles ?? [],
  }

  return { token, user }
}

// El backend invalida los tokens anteriores y devuelve uno nuevo para esta sesión
export async function changePassword(
  currentPassword: string,
  newPassword: string,
): Promise<LoginResult> {
  const response = await api.patch<ApiResponse<LoginResponse>>('/auth/me/password', {
    currentPassword,
    newPassword,
  })
  return toLoginResult(response.data.data.access_token)
}
