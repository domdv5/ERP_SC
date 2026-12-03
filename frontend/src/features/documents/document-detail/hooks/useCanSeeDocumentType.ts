import { canViewDocument } from '@/lib/document-permissions'
import { useAuthStore } from '@/stores/auth.store'
import type { DocumentType } from '../../types'

export function useCanSeeDocumentType() {
  const userPermissions = useAuthStore((state) => state.user?.permissions)
  return (type: DocumentType) => canViewDocument(type, userPermissions ?? [])
}
