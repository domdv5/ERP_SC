import { useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ClipboardList } from 'lucide-react'
import { getInventoryCase } from '../api'
import { BackLink, ErrorState } from '@/components/shared'
import { CaseDetailBody } from '../components/CaseDetailBody'
import { DetailSkeleton } from '../components/DetailSkeleton'

export default function InventoryCaseDetailPage() {
  const { id } = useParams<{ id: string }>()

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['inventory-cases', 'detail', id],
    queryFn: () => getInventoryCase(id!),
    enabled: Boolean(id),
    staleTime: 5 * 60 * 1000,
  })

  return (
    <div className="space-y-4">
      <nav aria-label="Ruta" className="flex items-center gap-2 text-sm text-content-muted">
        <BackLink to="/inventory-cases" />
        {data && (
          <>
            <span aria-hidden="true">/</span>
            <span className="text-content">Caso {data.number}</span>
          </>
        )}
      </nav>

      {isLoading && <DetailSkeleton />}

      {isError && (
        <div className="card-hard">
          <ErrorState message="Error al cargar el caso" onRetry={refetch} />
        </div>
      )}

      {data && (
        <CaseDetailBody key={`${data.id}:${data.status}:${data.reopenedAt}`} inventoryCase={data} />
      )}

      {!isLoading && !isError && !data && (
        <div className="card-hard p-8 text-center text-content-muted">
          <ClipboardList className="w-10 h-10 mx-auto mb-2" aria-hidden="true" />
          Caso no encontrado
        </div>
      )}
    </div>
  )
}
