import type { User } from '@/lib/session'

export interface LoginResponse {
  access_token: string
}

export interface LoginResult {
  token: string
  user: User
}
