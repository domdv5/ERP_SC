import { Plus } from 'lucide-react'
import type { UseFieldArrayAppend, UseFormGetValues, UseFormSetValue } from 'react-hook-form'
import { BarcodeScanInput } from '../../components/BarcodeScanInput'
import type { DocumentFormValues } from '../document-form.schema'
import type { DocumentTypeFlags } from '../document-type-flags.rules'
import { DocumentItemsTable } from './DocumentItemsTable'
import type { DocumentItems } from '../hooks/useDocumentItems'

type TableProps = Parameters<typeof DocumentItemsTable>[0]

interface DocumentItemsEditorProps {
  docType: DocumentFormValues['type']
  typeFlags: TableProps['typeFlags'] & Pick<DocumentTypeFlags, 'needsBrand'>
  items: DocumentItems
  append: UseFieldArrayAppend<DocumentFormValues, 'items'>
  register: TableProps['register']
  control: TableProps['control']
  setValue: UseFormSetValue<DocumentFormValues>
  watch: TableProps['watch']
  getValues: UseFormGetValues<DocumentFormValues>
  allowedBrandIds: string[]
  thirdPartySelectedName: string
}

export function DocumentItemsEditor({
  docType,
  typeFlags,
  items,
  append,
  register,
  control,
  setValue,
  watch,
  getValues,
  allowedBrandIds,
  thirdPartySelectedName,
}: DocumentItemsEditorProps) {
  const {
    fields,
    remove,
    scannedProductInfo,
    setScannedProductInfo,
    barcodeInputRef,
    setIsScanPending,
  } = items

  return (
    <div className="card-hard overflow-hidden">
      <div className="px-4 sm:px-6 py-4 border-b border-ui-divide flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base text-content">Ítems</h2>
          <p className="text-xs text-content-faint font-accent mt-0.5">Mínimo 1 ítem requerido</p>
        </div>
        <button
          type="button"
          onClick={() =>
            append({
              productId: '',
              productCode: '',
              productDesc: '',
              quantity: 1,
              unitCost: undefined,
              unitPrice: undefined,
              observaciones: undefined,
              addedAt: new Date().toISOString(),
            })
          }
          className="btn-primary flex items-center gap-2 px-3 py-1.5 text-sm"
        >
          <Plus className="w-4 h-4" />
          Agregar ítem
        </button>
      </div>

      <BarcodeScanInput
        ref={barcodeInputRef}
        docType={docType}
        append={append}
        getValues={getValues}
        setValue={setValue}
        onProductScanned={(productId, avgCost, unitOfMeasure, availableToSell, stockByWarehouse) =>
          setScannedProductInfo((prev) => ({
            ...prev,
            [productId]: { avgCost, unitOfMeasure, availableToSell, stockByWarehouse },
          }))
        }
        onPendingChange={setIsScanPending}
        supplierBrandIds={typeFlags.needsSupplier ? allowedBrandIds : undefined}
        disabled={
          (typeFlags.needsSupplier && !watch('thirdPartyId')) ||
          (typeFlags.needsBrand && !watch('brandId'))
        }
        disabledPlaceholder={
          typeFlags.needsBrand ? 'Selecciona proveedor y marca primero' : undefined
        }
        supplierName={thirdPartySelectedName}
      />

      {fields.length === 0 ? (
        <div className="py-10 text-center">
          <p className="text-content-muted text-sm">No hay ítems. Agrega el primero.</p>
        </div>
      ) : (
        <DocumentItemsTable
          fields={fields}
          docType={docType}
          typeFlags={typeFlags}
          remove={remove}
          register={register}
          control={control}
          setValue={setValue}
          watch={watch}
          getValues={getValues}
          scannedProductInfo={scannedProductInfo}
          allowedBrandIds={allowedBrandIds}
          barcodeInputRef={barcodeInputRef}
        />
      )}
    </div>
  )
}
