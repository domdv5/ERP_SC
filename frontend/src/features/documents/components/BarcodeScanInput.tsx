import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { ScanLine } from 'lucide-react'
import { toast } from 'sonner'
import type { UseFieldArrayAppend, UseFormGetValues, UseFormSetValue } from 'react-hook-form'
import { getProductByCode } from '@/features/products'
import { cn } from '@/lib/utils'
import type { ProductByCode, StockByWarehouse } from '@/features/products'
import type { DocumentType } from '../types'
import type { DocumentFormValues } from '../document-form/document-form.schema'
import { suggestedUnitCost } from '../suggested-unit-cost.rules'
import { createScanQueue, findRowIndexByCode } from '../scan-queue.rules'
import { findRowIndexToAdd, separatesRows } from '../row-grouping.rules'
import { prefillsSalePrice } from '../sale-price.rules'
import { parseScanQuantity } from '../scan-quantity.rules'

type ScanEntry = { code: string; quantity: number }

export interface BarcodeScanInputHandle {
  focus: () => void
}

interface BarcodeScanInputProps {
  docType: DocumentType
  append: UseFieldArrayAppend<DocumentFormValues, 'items'>
  getValues: UseFormGetValues<DocumentFormValues>
  setValue: UseFormSetValue<DocumentFormValues>
  onProductScanned: (
    productId: string,
    avgCost: number,
    unitOfMeasure: 'unidad' | 'docena',
    availableToSell: number,
    stockByWarehouse: StockByWarehouse[],
  ) => void
  // true mientras haya lecturas en la fila; el documento no se guarda hasta que vuelva a false
  onPendingChange?: (hasPending: boolean) => void
  // Marcas del proveedor elegido (solo compras/devoluciones); otra marca bloquea el escaneo, no solo avisa
  supplierBrandIds?: string[]
  disabled?: boolean
  // Solo para el mensaje de bloqueo por marca
  supplierName?: string
}

// Input siempre enfocado para lector de código de barras: cada Enter entra a la fila y suma cantidad o agrega fila
// No reusa el Combobox compartido porque ese solo funciona con mouse, incompatible con un lector
export const BarcodeScanInput = forwardRef<BarcodeScanInputHandle, BarcodeScanInputProps>(
  function BarcodeScanInput(
    {
      docType,
      append,
      getValues,
      setValue,
      onProductScanned,
      onPendingChange,
      supplierBrandIds,
      disabled,
      supplierName,
    },
    ref,
  ) {
    const inputRef = useRef<HTMLInputElement>(null)
    const quantityRef = useRef<HTMLInputElement>(null)
    const [quantityText, setQuantityText] = useState('1')
    // El 1 por defecto se reemplaza con el primer número digitado, no se le agrega detrás
    const quantityTypedRef = useRef(false)

    // El operador digita la cantidad y después pistolea: el foco vive en Cantidad
    useImperativeHandle(ref, () => ({
      focus: () => {
        if (!disabled) quantityRef.current?.focus()
      },
    }))

    useEffect(() => {
      if (disabled) return
      quantityRef.current?.focus()
    }, [disabled])

    const addQuantityTo = (index: number, productCode: string, quantity: number) => {
      const currentQty = Number(getValues(`items.${index}.quantity`)) || 0
      setValue(`items.${index}.quantity`, currentQty + quantity)
      setValue(`items.${index}.addedAt`, new Date().toISOString())
      toast.success(`${productCode} — cantidad +${quantity}`)
    }

    const processCode = async ({ code, quantity }: ScanEntry) => {
      const currentItems = getValues('items')
      // Producto ya en la fila que corresponde: suma sin ir al servidor; su precio y costo ya quedaron en la fila
      const rowIndex = findRowIndexByCode(currentItems, code, separatesRows(docType))
      if (rowIndex >= 0) {
        addQuantityTo(rowIndex, currentItems[rowIndex].productCode, quantity)
        return
      }

      let product: ProductByCode
      try {
        product = await getProductByCode(code)
      } catch (error) {
        if ((error as { response?: { status?: number } })?.response?.status === 404) {
          toast.error(`Código no encontrado: ${code}`)
        } else {
          toast.error('Error al buscar el producto')
        }
        return
      }

      // Bloqueo total, no solo aviso: marca distinta del proveedor elegido es siempre un error real
      if (supplierBrandIds !== undefined && !supplierBrandIds.includes(product.brandId)) {
        toast.error(
          `${product.code} no pertenece a las marcas de ${supplierName ?? 'este proveedor'}`,
        )
        return
      }

      const itemsNow = getValues('items')
      const existingIndex = findRowIndexToAdd(itemsNow, docType, product.id)
      if (existingIndex >= 0) {
        addQuantityTo(existingIndex, product.code, quantity)
        return
      }

      const avgCost = Number(product.avgCost)
      const salePrice = Number(product.salePrice)
      append(
        {
          productId: product.id,
          productCode: product.code,
          productDesc: product.description,
          quantity,
          unitCost: suggestedUnitCost(docType, product),
          unitPrice: prefillsSalePrice(docType) ? salePrice : undefined,
          observaciones: undefined,
          addedAt: new Date().toISOString(),
        },
        // El foco se queda en el escaneo para poder pistolear seguido
        { shouldFocus: false },
      )
      onProductScanned(
        product.id,
        avgCost,
        product.unitOfMeasure,
        product.availableToSell,
        product.stockByWarehouse,
      )
      toast.success(`${product.code} agregado`)
    }

    // La fila se crea una sola vez: lee siempre la versión de processCode con las props actuales
    const processCodeRef = useRef(processCode)
    processCodeRef.current = processCode
    const onPendingChangeRef = useRef(onPendingChange)
    onPendingChangeRef.current = onPendingChange
    const queueRef = useRef<ReturnType<typeof createScanQueue<ScanEntry>> | null>(null)
    queueRef.current ??= createScanQueue<ScanEntry>(
      (entry) => processCodeRef.current(entry),
      (pending) => onPendingChangeRef.current?.(pending > 0),
    )

    const resetQuantity = () => {
      quantityTypedRef.current = false
      setQuantityText('1')
      quantityRef.current?.focus()
    }

    const handleQuantityKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
      if (event.key === 'Enter') {
        event.preventDefault()
        if (parseScanQuantity(quantityText) === null) {
          toast.error('Cantidad no válida')
          resetQuantity()
          return
        }
        inputRef.current?.focus()
        return
      }
      if (event.key.length !== 1) return
      if (/\d/.test(event.key)) {
        if (quantityTypedRef.current) return
        event.preventDefault()
        quantityTypedRef.current = true
        const input = event.currentTarget
        input.value = event.key
        input.setSelectionRange(1, 1)
        setQuantityText(event.key)
        return
      }
      // Los códigos empiezan con letra: desde ahí lo que llega es el código, no la cantidad
      event.preventDefault()
      if (!inputRef.current) return
      inputRef.current.value = event.key
      inputRef.current.focus()
    }

    const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
      if (disabled) return
      if (event.key !== 'Enter') return
      event.preventDefault()
      const input = event.currentTarget
      const code = input.value.trim()
      // Se limpia ya, no al terminar: la siguiente lectura no se mezcla con esta
      input.value = ''
      if (!code) return
      const quantity = parseScanQuantity(quantityText)
      if (quantity === null) {
        toast.error('Cantidad no válida')
        resetQuantity()
        return
      }
      // La cantidad se toma al leer, no al procesar: la fila puede estar ocupada con lecturas anteriores
      queueRef.current?.enqueue({ code, quantity })
      resetQuantity()
    }

    return (
      <div className="px-4 sm:px-6 py-4 border-b border-ui-divide bg-brand-secondary/5">
        <div className="flex items-end gap-2 w-full sm:max-w-md">
          <div className="w-20 shrink-0">
            <label
              htmlFor="scan-quantity"
              className="block text-xs font-semibold text-content-faint uppercase tracking-wider mb-1.5"
            >
              Cantidad
            </label>
            <input
              id="scan-quantity"
              ref={quantityRef}
              type="text"
              inputMode="numeric"
              value={quantityText}
              onChange={(event) => {
                quantityTypedRef.current = true
                setQuantityText(event.target.value)
              }}
              onKeyDown={handleQuantityKeyDown}
              autoComplete="off"
              disabled={disabled}
              className="input-hard w-full px-3 py-2.5 sm:py-2 text-sm text-right disabled:opacity-50 disabled:cursor-not-allowed"
            />
          </div>
          <div className="flex-1 min-w-0">
            <label className="block text-xs font-semibold text-content-faint uppercase tracking-wider mb-1.5">
              Escaneo rápido
            </label>
            <div className="relative w-full">
              <ScanLine className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-content-faint pointer-events-none" />
              <input
                ref={inputRef}
                type="text"
                defaultValue=""
                onKeyDown={handleKeyDown}
                placeholder={
                  disabled ? 'Selecciona un proveedor primero' : 'Escanear código de barras...'
                }
                autoComplete="off"
                disabled={disabled}
                className={cn(
                  'input-hard w-full pl-9 pr-3 py-2.5 sm:py-2 text-sm placeholder:text-content-faint',
                  'disabled:opacity-50 disabled:cursor-not-allowed',
                )}
              />
            </div>
          </div>
        </div>
      </div>
    )
  },
)
