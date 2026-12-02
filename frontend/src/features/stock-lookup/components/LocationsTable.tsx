import { MapPin } from 'lucide-react'
import { EmptyState } from '@/components/shared'
import type { ProductLocation } from '@/features/products'

interface LocationsTableProps {
  locations: ProductLocation[]
}

export function LocationsTable({ locations }: LocationsTableProps) {
  if (locations.length === 0) {
    return (
      <EmptyState
        icon={MapPin}
        title="Sin bultos asignados"
        description="Este producto no tiene stock ubicado en ningún bulto todavía"
      />
    )
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b-2 border-ui-border-medium">
            {[
              { label: 'Bodega', align: 'text-left' },
              { label: 'Zona', align: 'text-left' },
              { label: 'Bulto', align: 'text-left' },
              { label: 'Cantidad', align: 'text-right' },
            ].map((column) => (
              <th
                key={column.label}
                className={`${column.align} text-xs font-semibold text-content-faint uppercase tracking-wider px-5 py-3`}
              >
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-ui-divide">
          {locations.map((location) => (
            <tr
              key={`${location.warehouseId}-${location.zoneName}-${location.binCode}`}
              className="hover:bg-surface-raised transition-colors"
            >
              <td className="px-5 py-3.5 text-content">{location.warehouseName}</td>
              <td className="px-5 py-3.5 text-content-muted text-xs">{location.zoneName}</td>
              <td className="px-5 py-3.5 text-content-muted text-xs font-mono">
                #{location.binCode}
              </td>
              <td className="px-5 py-3.5 text-right text-content font-medium text-xs">
                {location.quantity.toLocaleString('es-CO')}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
