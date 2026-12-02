import { ROLE_LABELS } from './users.constants'
import type { AppUser } from './types'

export function getRoleLabel(name: string): string {
  return ROLE_LABELS[name] ?? name.replace(/_/g, ' ')
}

export function getRoleNames(user: AppUser): string {
  return user.userRoles.map((userRole) => getRoleLabel(userRole.role.name)).join(', ') || '—'
}
