import type { AppUser } from '../types'
import type { UserFormValues } from './user-form.schema'

export function mapUserToFormValues(user?: AppUser): UserFormValues {
  return {
    name: user?.name ?? '',
    username: user?.username ?? '',
    password: '',
    confirmPassword: '',
    roleIds: user?.userRoles.map((userRole) => userRole.role.id) ?? [],
    active: user?.active ?? true,
  }
}
