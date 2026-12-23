import { Trash2 } from 'lucide-react'
import {
  Controller,
  type Control,
  type UseFormRegister,
  type UseFormSetValue,
  type UseFormWatch,
  type UseFormGetValues,
} from 'react-hook-form'
import { Combobox, HintText, ThousandsInput } from '@/components/shared'
import type { StockByWarehouse } from '@/features/products'
import { formatCOP, formatDateTimeBogota } from '@/lib/format'
import { computeOfficialLineTax } from '../../tax.rules'
import type { DocumentType } from '../../types'
import type { DocumentFormValues } from '../document-form.schema'
import { AvailableStockHint } from '../../components/AvailableStockHint'
import { useProductRow } from '../hooks/useProductRow'

interface ProductRowProps {
  index: number
  docType: DocumentType
  showTime?: boolean
  onRemove: () => void
  register: UseFormRegister<DocumentFormValues>
  control: Control<DocumentFormValues>
  setValue: UseFormSetValue<DocumentFormValues>
  watch: UseFormWatch<DocumentFormValues>
  getValues: UseFormGetValues<DocumentFormValues>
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
  const {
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
  } = useProductRow({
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
  })

  return (
    <>
      <tr className="group">
        {/* Buscador de producto */}
        <td className="px-3 py-2 min-w-[260px]">
          <Combobox
            value={productId ?? ''}
            onChange={handleProductChange}
            options={displayOptions}
            isLoading={isLoadingProducts}
            disabled={noSupplierYet || noBrandYet}
            placeholder={
              noSupplierYet
                ? 'Selecciona un proveedor primero'
                : noBrandYet
                  ? 'Selecciona una marca primero'
                  : 'Selecciona un producto...'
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
