import type { ProductListItem } from '../types'
import type { ProductFormValues } from './product-form.schema'

export function mapProductToFormValues(product?: ProductListItem): ProductFormValues {
  return {
    code: product?.code ?? '',
    legacyCode: product?.legacyCode ?? '',
    description: product?.description ?? '',
    brandId: product?.brandId ?? '',
    genderId: product?.genderId ?? '',
    categoryId: product?.categoryId ?? '',
    // Vacío pasajero al crear; el schema igual exige el valor al enviar.
    salePrice: (product?.salePrice ?? undefined) as number,
    minSalePrice: (product?.minSalePrice ?? undefined) as number,
    unitOfMeasure: product?.unitOfMeasure ?? 'unidad',
  }
}
