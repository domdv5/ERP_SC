import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useDebounce } from 'use-debounce'
import { toast } from 'sonner'
import type { ComboboxOption } from '@/components/shared'
import { getProducts } from '@/features/products'
import type { ProductListItem, StockByWarehouse } from '@/features/products'
import { suggestedUnitCost } from '../../suggested-unit-cost.rules'
import { takesStockOut } from '../../available-stock.rules'
import { findRowIndexToPick, sumQuantityByProduct } from '../../row-grouping.rules'
import type { UseProductRowParams } from '../types'

export function useProductRow({
  index,
  docType,
  onRemove,
  setValue,
  watch,
  getValues,
  initialAvgCost,
  initialUnitOfMeasure,
  initialAvailableToSell,
  initialStockByWarehouse,
  supplierBrandIds,
}: UseProductRowParams) {
  const [productSearch, setProductSearch] = useState('')
  const [debouncedProductSearch] = useDebounce(productSearch, 400)
  // Costo promedio del producto al momento de elegirlo, solo para comparar contra lo digitado.
  const [selectedAvgCost, setSelectedAvgCost] = useState<number | null>(
    () => initialAvgCost ?? null,
  )
  // Solo informativa (traslados); nunca entra en ningún cálculo de cantidad, costo o stock.
  const [selectedUnitOfMeasure, setSelectedUnitOfMeasure] = useState<'unidad' | 'docena' | null>(
    () => initialUnitOfMeasure ?? null,
  )
  // Puede ser negativo si ya está sobre-reservado; es solo aviso temprano, el backend valida de verdad al confirmar.
  const [selectedAvailableToSell, setSelectedAvailableToSell] = useState<number | null>(
    () => initialAvailableToSell ?? null,
  )
  const [selectedStockByWarehouse, setSelectedStockByWarehouse] = useState<
    StockByWarehouse[] | null
  >(() => initialStockByWarehouse ?? null)

  const productId = watch(`items.${index}.productId`)
  const productCode = watch(`items.${index}.productCode`)
  const productDesc = watch(`items.${index}.productDesc`)
  const quantity = watch(`items.${index}.quantity`) ?? 0
  const unitCost = watch(`items.${index}.unitCost`) ?? 0
  const unitPrice = watch(`items.${index}.unitPrice`) ?? 0

  const subtotal = Number(quantity) * Number(unitCost)
  // El aviso de disponible compara contra todas las filas del mismo producto
  const totalProductQuantity = sumQuantityByProduct(watch('items'), productId)
  // Solo en traslados: mismo producto repartido en varios bultos, cada uno con talla distinta.
  const showObservaciones = docType === 'T'
  // Sin proveedor elegido el buscador queda deshabilitado, no se muestra sin filtrar.
  const needsSupplier = docType === 'CM' || docType === 'DVC' || docType === 'CMO'
  const noSupplierYet = needsSupplier && !watch('thirdPartyId')
  // La compra es de una sola marca: sin elegirla tampoco se busca.
  const purchaseBrandId = docType === 'CM' ? watch('brandId') : undefined
  const noBrandYet = docType === 'CM' && !purchaseBrandId
  const showCost = docType === 'CM' || docType === 'DVC' || docType === 'EAI' || docType === 'CMO'
  // CMO digita el valor sin IVA: la columna extra muestra el IVA 19% de la línea.
  const showTax = docType === 'CMO'
  // SAJ/T nunca dejan digitar costo: SAJ usa siempre el costo promedio, T solo lo muestra de referencia.
  const showCostReadonly = docType === 'SAJ' || docType === 'T'
  // SAJ/T no llenan el costo de línea, así que el subtotal se calcula aparte con el costo promedio.
  const readonlySubtotal = selectedAvgCost !== null ? Number(quantity) * selectedAvgCost : null

  // PV/REM/DVV no llevan costo (son venta): el campo editable es el precio de venta.
  const showPrice = docType === 'PV' || docType === 'REM' || docType === 'DVV'
  const priceSubtotal = Number(quantity) * Number(unitPrice)
  // Disponible neteado de reservas en todo documento que saca mercancía, salvo traslados (usan la bodega origen).
  const showSaleAvailability = takesStockOut(docType) && docType !== 'T'

  // Disponible de la bodega origen, no del bulto concreto (el backend valida a nivel de bulto al confirmar).
  const showTransferAvailability = docType === 'T'
  const sourceWarehouseId = watch('warehouseId')
  const availableInSourceWarehouse =
    showTransferAvailability && sourceWarehouseId
      ? (selectedStockByWarehouse?.find((stock) => stock.warehouseId === sourceWarehouseId)
          ?.available ?? null)
      : null

  // Ventas/salidas: disponible de las tiendas neteado de reservas. Traslados: disponible de la bodega origen (en tienda también neteado). Fuentes distintas, no mezclar.
  const displayAvailableStock = showSaleAvailability
    ? selectedAvailableToSell
    : availableInSourceWarehouse

  // Avisos secundarios en fila aparte para no empujar los inputs de la fila principal fuera de columna.
  const showUnitOfMeasureHint = docType === 'T' && selectedUnitOfMeasure === 'docena'
  const hasSecondaryRow = showUnitOfMeasureHint

  const hasSearch = debouncedProductSearch.length >= 1
  const thirdPartyId = watch('thirdPartyId')

  const { data: productData, isLoading: isLoadingProducts } = useQuery({
    queryKey: ['products-search', debouncedProductSearch, thirdPartyId, purchaseBrandId],
    queryFn: () =>
      getProducts({
        search: debouncedProductSearch,
        page: 1,
        limit: 30,
        // El backend ignora brandId si llega supplierId, por eso va uno u otro.
        supplierId: needsSupplier && !purchaseBrandId ? thirdPartyId : undefined,
        brandId: purchaseBrandId,
      }),
    staleTime: 2 * 60 * 1000,
    enabled: hasSearch && !noSupplierYet && !noBrandYet,
  })

  const productOptions: ComboboxOption[] = (productData?.items ?? []).map(
    (product: ProductListItem) => ({
      id: product.id,
      label: `${product.code} — ${product.description}`,
    }),
  )

  const displayOptions: ComboboxOption[] =
    productId && !hasSearch
      ? [{ id: productId, label: `${productCode} — ${productDesc}` }]
      : productOptions

  const handleProductChange = (id: string) => {
    const product = productData?.items.find((item: ProductListItem) => item.id === id)

    // Chequeo extra por si llegó a las opciones un producto de marca equivocada (p. ej. caché vieja).
    if (
      needsSupplier &&
      supplierBrandIds !== undefined &&
      product &&
      !supplierBrandIds.includes(product.brandId)
    ) {
      toast.error(
        docType === 'CM'
          ? `${product.code} no pertenece a la marca de la compra`
          : `${product.code} no pertenece a las marcas del proveedor seleccionado`,
      )
      return
    }

    const currentItems = getValues('items')
    const existingIndex = findRowIndexToPick(currentItems, docType, id, index)

    if (existingIndex >= 0) {
      // Se suma en la fila que corresponde según el tipo (ver row-grouping.rules.ts) en vez de duplicar.
      const currentRowQty = Number(currentItems[index].quantity) || 0
      const existingQty = Number(currentItems[existingIndex].quantity) || 0
      setValue(`items.${existingIndex}.quantity`, existingQty + currentRowQty)
      onRemove()
      toast.success(`${product?.code} ya estaba en la lista — cantidad sumada`)
      return
    }

    setValue(`items.${index}.productId`, id)
    setValue(`items.${index}.productCode`, product?.code ?? '')
    setValue(`items.${index}.productDesc`, product?.description ?? '')
    setSelectedAvgCost(product?.avgCost ? Number(product.avgCost) : null)
    setSelectedUnitOfMeasure(product?.unitOfMeasure ?? null)
    setSelectedAvailableToSell(product?.availableToSell ?? null)
    setSelectedStockByWarehouse(product?.stockByWarehouse ?? null)
    const suggestedCost = product ? suggestedUnitCost(docType, product) : undefined
    if (showCost && suggestedCost !== undefined) {
      setValue(`items.${index}.unitCost`, suggestedCost)
    }
    if (showPrice && product?.salePrice) {
      setValue(`items.${index}.unitPrice`, Number(product.salePrice))
    }
  }

  return {
    productSearch,
    setProductSearch,
    selectedAvgCost,
    productId,
    subtotal,
    totalProductQuantity,
    showObservaciones,
    noSupplierYet,
    noBrandYet,
    showCost,
    showTax,
    showCostReadonly,
    readonlySubtotal,
    showPrice,
    priceSubtotal,
    displayAvailableStock,
    showUnitOfMeasureHint,
    hasSecondaryRow,
    isLoadingProducts,
    displayOptions,
    handleProductChange,
  }
}
