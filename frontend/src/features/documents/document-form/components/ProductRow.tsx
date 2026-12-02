import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useDebounce } from 'use-debounce'
import { Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import {
  Controller,
  type Control,
  type UseFormRegister,
  type UseFormSetValue,
  type UseFormWatch,
  type UseFormGetValues,
} from 'react-hook-form'
import { Combobox, HintText, ThousandsInput } from '@/components/shared'
import type { ComboboxOption } from '@/components/shared'
import { getProducts } from '@/features/products'
import { formatCOP, formatDateTimeBogota } from '@/lib/format'
import { suggestedUnitCost } from '../../suggested-unit-cost.rules'
import { computeOfficialLineTax } from '../../tax.rules'
import type { ProductListItem, StockByWarehouse } from '@/features/products'
import type { DocumentType } from '../../types'
import type { FormValues } from '../document-form.schema'
import { AvailableStockHint } from '../../components/AvailableStockHint'
import { takesStockOut } from '../../available-stock.rules'
import { findRowIndexToPick, sumQuantityByProduct } from '../../row-grouping.rules'

interface ProductRowProps {
  index: number
  docType: DocumentType
  showTime?: boolean
  onRemove: () => void
  register: UseFormRegister<FormValues>
  control: Control<FormValues>
  setValue: UseFormSetValue<FormValues>
  watch: UseFormWatch<FormValues>
  getValues: UseFormGetValues<FormValues>
  // Ya conocido al crear la fila (p. ej. por escaneo), para no dejar vacíos el aviso de desviación y la celda readonly.
  initialAvgCost?: number
  // Ya conocido al crear la fila (p. ej. por escaneo); no siempre pasa por su propio buscador.
  initialUnitOfMeasure?: 'unidad' | 'docena'
  // Ya conocido al crear la fila (p. ej. por escaneo); alimenta el aviso de "cantidad mayor al disponible".
  initialAvailableToSell?: number
  // Ya conocido al crear la fila por escaneo; alimenta el disponible en bodega origen de los traslados.
  initialStockByWarehouse?: StockByWarehouse[]
  // Devuelve el foco al escáner al confirmar cantidad con Enter, se haya creado la fila por escaneo o a mano.
  onQuantityConfirmed?: () => void
  // Marcas del proveedor elegido (solo compras/devoluciones); sin valor cuando el tipo no usa este filtro.
  supplierBrandIds?: string[]
}

export function ProductRow({
  index,
  docType,
  showTime = false,
  onRemove,
  register,
  control,
  setValue,
  watch,
  getValues,
  initialAvgCost,
  initialUnitOfMeasure,
  initialAvailableToSell,
  initialStockByWarehouse,
  onQuantityConfirmed,
  supplierBrandIds,
}: ProductRowProps) {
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
    queryKey: ['products-search', debouncedProductSearch, thirdPartyId],
    queryFn: () =>
      getProducts({
        search: debouncedProductSearch,
        page: 1,
        limit: 30,
        supplierId: needsSupplier ? thirdPartyId : undefined,
      }),
    staleTime: 2 * 60 * 1000,
    enabled: hasSearch && !noSupplierYet,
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

  return (
    <>
      <tr className="group">
        {/* Buscador de producto */}
        <td className="px-3 py-2 min-w-[260px]">
          <Combobox
            value={productId ?? ''}
            onChange={(id) => {
              const product = productData?.items.find((item: ProductListItem) => item.id === id)

              // Chequeo extra por si llegó a las opciones un producto de marca equivocada (p. ej. caché vieja).
              if (
                needsSupplier &&
                supplierBrandIds !== undefined &&
                product &&
                !supplierBrandIds.includes(product.brandId)
              ) {
                toast.error(`${product.code} no pertenece a las marcas del proveedor seleccionado`)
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
            }}
            options={displayOptions}
            isLoading={isLoadingProducts}
            disabled={noSupplierYet}
            placeholder={
              noSupplierYet ? 'Selecciona un proveedor primero' : 'Selecciona un producto...'
            }
            searchValue={productSearch}
            onSearchChange={setProductSearch}
          />
          <input type="hidden" {...register(`items.${index}.productId`)} />
          <input type="hidden" {...register(`items.${index}.productCode`)} />
          <input type="hidden" {...register(`items.${index}.productDesc`)} />
        </td>

        {/* Cantidad */}
        <td className="px-3 py-2 w-32">
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              min={1}
              step={1}
              {...register(`items.${index}.quantity`)}
              onKeyDown={(event) => {
                if (event.key !== 'Enter') return
                event.preventDefault()
                onQuantityConfirmed?.()
              }}
              className="input-hard w-full min-w-0 px-3 py-2 text-sm text-content transition-all border-ui-border-medium"
            />
            <AvailableStockHint available={displayAvailableStock} quantity={totalProductQuantity} />
          </div>
        </td>

        {/* Observaciones (talla) — solo en traslados */}
        {showObservaciones && (
          <td className="px-3 py-2 w-40">
            <input
              type="text"
              maxLength={500}
              placeholder="Talla / nota..."
              {...register(`items.${index}.observaciones`)}
              className="input-hard w-full px-3 py-2 text-sm text-content placeholder:text-content-faint transition-all border-ui-border-medium"
            />
          </td>
        )}

        {/* Costo unitario */}
        {showCost && (
          <td className="px-3 py-2 w-36">
            <Controller
              control={control}
              name={`items.${index}.unitCost`}
              render={({ field }) => (
                <ThousandsInput
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  name={field.name}
                  ref={field.ref}
                  className="bg-surface-raised"
                />
              )}
            />
          </td>
        )}

        {/* Costo unitario — de solo lectura en salidas por ajuste y traslados: el backend siempre usa el costo promedio del producto */}
        {showCostReadonly && (
          <td className="px-3 py-2 w-36">
            {/* Mismo campo que el costo editable, bloqueado, para que se lea igual en todos los documentos */}
            <ThousandsInput
              value={selectedAvgCost ?? undefined}
              onChange={() => {}}
              placeholder="—"
              disabled
              className="disabled:opacity-100"
            />
          </td>
        )}

        {/* Precio unitario — solo preventas y remisiones: editable, prellenado con el precio de venta, sin costo */}
        {showPrice && (
          <td className="px-3 py-2 w-36">
            <Controller
              control={control}
              name={`items.${index}.unitPrice`}
              render={({ field }) => (
                <ThousandsInput
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  name={field.name}
                  ref={field.ref}
                  className="bg-surface-raised"
                />
              )}
            />
          </td>
        )}

        {/* Subtotal */}
        <td className="px-3 py-2 w-32 text-right">
          <span className="text-sm text-content-secondary font-medium">
            {showCost
              ? formatCOP(subtotal)
              : showCostReadonly && readonlySubtotal !== null
                ? formatCOP(readonlySubtotal)
                : showPrice
                  ? formatCOP(priceSubtotal)
                  : '—'}
          </span>
        </td>

        {/* IVA de la línea — solo compra oficial */}
        {showTax && (
          <td className="px-3 py-2 w-28 text-right">
            <span className="text-sm text-content-muted">
              {formatCOP(computeOfficialLineTax(subtotal))}
            </span>
          </td>
        )}

        {showTime && (
          <td className="px-3 py-2 w-40">
            <span className="text-xs text-content-muted font-mono">
              {formatDateTimeBogota(watch(`items.${index}.addedAt`))}
            </span>
          </td>
        )}

        {/* Quitar */}
        <td className="px-3 py-2 w-12 text-center">
          <button
            type="button"
            onClick={onRemove}
            className="p-1.5 rounded-lg text-content-faint hover:text-red-500 hover:bg-red-500/10 transition-colors lg:opacity-0 lg:group-hover:opacity-100"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </td>
      </tr>

      {/* Fila secundaria — avisos de texto, separados de la fila de controles para que ningún
          texto extra empuje hacia abajo un input y desalinee la fila. Usa los mismos anchos de
          columna que la fila principal, con menos espacio arriba y abajo para sentirse pegada a
          ella. Solo se muestra si hay algo que mostrar. */}
      {hasSecondaryRow && (
        <tr>
          <td className="px-3 pt-0 pb-2 min-w-[260px]"></td>
          <td className="px-3 pt-0 pb-2 w-32">
            {showUnitOfMeasureHint && <HintText variant="neutral">Se maneja por docena</HintText>}
          </td>
          {showObservaciones && <td className="px-3 pt-0 pb-2 w-40" />}
          {(showCost || showCostReadonly || showPrice) && <td className="px-3 pt-0 pb-2 w-36" />}
          <td className="px-3 pt-0 pb-2 w-32" />
          {showTax && <td className="px-3 pt-0 pb-2 w-28" />}
          {showTime && <td className="px-3 pt-0 pb-2 w-40" />}
          <td className="px-3 pt-0 pb-2 w-12" />
        </tr>
      )}
    </>
  )
}
