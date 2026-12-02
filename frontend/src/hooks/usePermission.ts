import { useAuthStore } from '@/stores/auth.store'

// Lee permissions[] del JWT ya cargado en el store — síncrono, sin request nueva
export function usePermission(permission: string): boolean {
  return useAuthStore((s) => s.hasPermission(permission))
}
