import { useMemo } from 'react'
import { useQueries } from '@tanstack/react-query'
import { getProductByCode } from '@/features/products'
import { findPriceFloorViolations } from '../checkout.rules'
import type { DocumentFormValues } from '../../document-form/document-form.schema'

// El escaneo no trae precio mínimo ni producto completo; se pide el detalle de cada código del carrito aparte.
export function useCartProducts(cartItems: DocumentFormValues['items']) {
  // Clave por códigos, no por referencia: elegir producto en una fila vacía no cambia la referencia del arreglo
  const codesKey = JSON.stringify(cartItems.map((item) => item.productCode ?? ''))
  const uniqueProductCodes = useMemo(
    () => Array.from(new Set((JSON.parse(codesKey) as string[]).filter(Boolean))),
    [codesKey],
  )

  const productDetailQueries = useQueries({
    queries: uniqueProductCodes.map((code) => ({
      queryKey: ['product-by-code', code],
      queryFn: () => getProductByCode(code),
      staleTime: 5 * 60 * 1000,
    })),
  })

  const productDetailByCode = useMemo(() => {
    const map = new Map<string, { minSalePrice: number; availableToSell: number; id: string }>()
    productDetailQueries.forEach((query) => {
      if (query.data) map.set(query.data.code, query.data)
    })
    return map
  }, [productDetailQueries])

  const minSalePriceByProductId = useMemo(() => {
    const map = new Map<string, number>()
    productDetailByCode.forEach((detail) => map.set(detail.id, detail.minSalePrice))
    return map
  }, [productDetailByCode])

  const priceFloorViolations = findPriceFloorViolations(
    cartItems
      .filter((item) => item.productId)
      .map((item) => ({
        productId: item.productId,
        code: item.productCode,
        unitPrice: Number(item.unitPrice ?? 0),
      })),
    minSalePriceByProductId,
  )

  return { productDetailByCode, minSalePriceByProductId, priceFloorViolations }
}
