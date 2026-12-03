import type { ProductLocationsResult } from '@/features/products'

export const UNIT_LABELS: Record<ProductLocationsResult['product']['unitOfMeasure'], string> = {
  unidad: 'Unidad',
  docena: 'Docena',
}
