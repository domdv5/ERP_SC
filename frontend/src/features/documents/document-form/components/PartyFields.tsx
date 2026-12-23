import {
  Controller,
  type Control,
  type UseFieldArrayReplace,
  type UseFormGetValues,
  type UseFormSetValue,
} from 'react-hook-form'
import { Info } from 'lucide-react'
import { Combobox, CustomerBranchSelect } from '@/components/shared'
import type { DocumentSourceRef } from '../../types'
import type { DocumentFormValues } from '../document-form.schema'
import type { DocumentTypeFlags } from '../document-type-flags.rules'
import type { DocumentParties } from '../hooks/useDocumentParties'

interface PartyFieldsProps {
  control: Control<DocumentFormValues>
  setValue: UseFormSetValue<DocumentFormValues>
  getValues: UseFormGetValues<DocumentFormValues>
  replace: UseFieldArrayReplace<DocumentFormValues, 'items'>
  docType: DocumentFormValues['type']
  typeFlags: Pick<
    DocumentTypeFlags,
    | 'needsThirdParty'
    | 'needsCustomer'
    | 'needsSupplier'
    | 'needsSeller'
    | 'needsReceiver'
    | 'needsBrand'
  >
  parties: DocumentParties
  setSourceRef: (ref: DocumentSourceRef | null) => void
}

export function PartyFields({
  control,
  setValue,
  getValues,
  replace,
  docType,
  typeFlags: {
    needsThirdParty,
    needsCustomer,
    needsSupplier,
    needsSeller,
    needsReceiver,
    needsBrand,
  },
  parties,
  setSourceRef,
}: PartyFieldsProps) {
  const {
    thirdPartySearch,
    setThirdPartySearch,
    setThirdPartySelectedName,
    isLoadingThirdParties,
    thirdPartyDisplayOptions,
    currentThirdPartyId,
    findThirdParty,
    customerBranches,
    isLoadingBranches,
    selectedSupplierBrands,
    setSelectedSupplierBrands,
    selectedSupplierDiscountNotes,
    setSelectedSupplierDiscountNotes,
    sellerSearch,
    setSellerSearch,
    setSellerSelectedName,
    isLoadingSeller,
    sellerDisplayOptions,
    receiverSearch,
    setReceiverSearch,
    setReceiverSelectedName,
    isLoadingReceiver,
    receiverDisplayOptions,
  } = parties

  return (
    <>
      {/* Tercero — proveedor en compras y devoluciones, cliente en preventas y remisiones */}
      {needsThirdParty && (
        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-content-secondary">
            {needsCustomer ? 'Cliente' : 'Proveedor'} <span className="text-red-500">*</span>
          </label>
          <Controller
            name="thirdPartyId"
            control={control}
            render={({ field }) => (
              <Combobox
                value={field.value ?? ''}
                onChange={(selectedId, option) => {
                  field.onChange(selectedId)
                  setThirdPartySelectedName(option.label)
                  setValue('customerBranchId', undefined)

                  const thirdParty = findThirdParty(selectedId)
                  const supplierBrands = thirdParty?.supplier?.brands ?? []
                  setSelectedSupplierBrands(supplierBrands)
                  setValue(
                    'brandId',
                    needsBrand && supplierBrands.length === 1 ? supplierBrands[0].id : undefined,
                  )
                  setSelectedSupplierDiscountNotes(thirdParty?.supplier?.discountNotes ?? undefined)

                  // El backend exige mismo proveedor entre la CMO y su CM origen: cambiar de proveedor suelta el vínculo.
                  if (docType === 'CMO' && getValues('sourceDocumentId')) {
                    setValue('sourceDocumentId', undefined)
                    setSourceRef(null)
                  }

                  // Cambiar de proveedor invalida la marca de los ítems ya cargados y los vacía; en PV/REM (sin filtro de marca) no aplica.
                  if (needsSupplier && getValues('items').length > 0) {
                    replace([])
                  }
                }}
                options={thirdPartyDisplayOptions}
                isLoading={isLoadingThirdParties}
                placeholder={
                  needsCustomer ? 'Selecciona un cliente...' : 'Selecciona un proveedor...'
                }
                searchValue={thirdPartySearch}
                onSearchChange={setThirdPartySearch}
              />
            )}
          />
          {docType === 'CM' && selectedSupplierDiscountNotes && (
            <div className="flex items-start gap-2 px-3 py-2.5 rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-500/20 dark:text-blue-400">
              <Info className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="text-xs">
                <p className="font-medium">Condiciones de descuento</p>
                <p className="font-accent mt-0.5 whitespace-pre-wrap">
                  {selectedSupplierDiscountNotes}
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Marca — solo compras */}
      {needsBrand && currentThirdPartyId && (
        <Controller
          name="brandId"
          control={control}
          render={({ field }) => (
            <div className="space-y-1.5">
              <label
                htmlFor="purchase-brand"
                className="block text-sm font-medium text-content-secondary"
              >
                Marca <span className="text-red-500">*</span>
              </label>
              <select
                id="purchase-brand"
                ref={field.ref}
                value={field.value ?? ''}
                onBlur={field.onBlur}
                onChange={(event) => {
                  const hadBrand = Boolean(field.value)
                  field.onChange(event.target.value || undefined)
                  // Un borrador anterior al campo llega con productos y sin marca: esos se conservan.
                  if (hadBrand && getValues('items').length > 0) replace([])
                }}
                disabled={selectedSupplierBrands.length === 0}
                className="input-hard w-full px-3 py-2 text-sm text-content transition-all border-ui-border-medium disabled:opacity-60"
              >
                <option value="">
                  {selectedSupplierBrands.length === 0
                    ? 'Este proveedor no tiene marcas activas'
                    : 'Selecciona una marca...'}
                </option>
                {selectedSupplierBrands.map((brand) => (
                  <option key={brand.id} value={brand.id}>
                    {brand.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        />
      )}

      {needsCustomer && currentThirdPartyId && (
        <Controller
          name="customerBranchId"
          control={control}
          render={({ field }) => (
            <CustomerBranchSelect
              branches={customerBranches}
              value={field.value ?? ''}
              onChange={field.onChange}
              isLoading={isLoadingBranches}
            />
          )}
        />
      )}

      {/* Vendedora — solo preventas y remisiones */}
      {needsSeller && (
        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-content-secondary">
            Vendedora <span className="text-red-500">*</span>
          </label>
          <Controller
            name="sellerId"
            control={control}
            render={({ field }) => (
              <Combobox
                value={field.value ?? ''}
                onChange={(selectedId, option) => {
                  field.onChange(selectedId)
                  setSellerSelectedName(option.label)
                }}
                options={sellerDisplayOptions}
                isLoading={isLoadingSeller}
                placeholder="Selecciona una vendedora..."
                searchValue={sellerSearch}
                onSearchChange={setSellerSearch}
              />
            )}
          />
        </div>
      )}

      {/* Recibido por — solo compras */}
      {needsReceiver && (
        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-content-secondary">
            Recibido por <span className="text-red-500">*</span>
          </label>
          <Controller
            name="receiverId"
            control={control}
            render={({ field }) => (
              <Combobox
                value={field.value ?? ''}
                onChange={(selectedId, option) => {
                  field.onChange(selectedId)
                  setReceiverSelectedName(option.label)
                }}
                options={receiverDisplayOptions}
                isLoading={isLoadingReceiver}
                placeholder="Selecciona quién recibió la mercancía..."
                searchValue={receiverSearch}
                onSearchChange={setReceiverSearch}
              />
            )}
          />
        </div>
      )}
    </>
  )
}
