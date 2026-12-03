import { formatCityLabel } from '@/lib/format'
import type { CityWithDepartment, DocumentType, PersonType, ThirdPartyDetail } from '../types'
import type { ThirdPartyFormValues } from './third-party-form.schema'

function formatCity(city: CityWithDepartment | null | undefined) {
  return city ? formatCityLabel(city.name, city.department.name) : ''
}

export function buildThirdPartyEmptyValues(onlyCustomer: boolean): ThirdPartyFormValues {
  return {
    personType: 'natural',
    documentType: 'CC',
    documentNumber: '',
    isCustomer: onlyCustomer,
    isSupplier: false,
    isSeller: false,
    isReceiver: false,
    brands: [],
    branches: [],
  }
}

export function flattenDefaults(thirdParty: ThirdPartyDetail): Partial<ThirdPartyFormValues> {
  return {
    name: thirdParty.name,
    personType: thirdParty.personType as PersonType,
    documentType: thirdParty.documentType as DocumentType,
    documentNumber: thirdParty.documentNumber,
    firstName: thirdParty.firstName ?? '',
    lastName: thirdParty.lastName ?? '',
    email: thirdParty.email ?? '',
    phone: thirdParty.phone ?? '',
    address: thirdParty.address ?? '',
    cityCode: thirdParty.cityCode ?? '',
    ivaResponsible:
      thirdParty.ivaResponsible === true
        ? 'true'
        : thirdParty.ivaResponsible === false
          ? 'false'
          : '',
    withholdingAgentType: thirdParty.withholdingAgentType ?? '',
    taxRegime: thirdParty.taxRegime ?? '',
    isSeller: thirdParty.isSeller ?? false,
    isReceiver: thirdParty.isReceiver ?? false,
    isCustomer: thirdParty.customer != null,
    isSupplier: thirdParty.supplier != null,
    // Los montos llegan como texto (Decimal); se pasan a número para el input.
    creditLimit:
      thirdParty.customer?.creditLimit != null
        ? Number(thirdParty.customer.creditLimit)
        : undefined,
    discount:
      thirdParty.customer?.discount != null ? Number(thirdParty.customer.discount) : undefined,
    internalNumber: thirdParty.supplier?.internalNumber,
    discountNotes: thirdParty.supplier?.discountNotes ?? undefined,
    brands: thirdParty.supplier?.brands?.map((brand) => brand.name) ?? [],
    branches:
      thirdParty.customer?.branches?.map((branch) => ({
        id: branch.id,
        name: branch.name,
        address: branch.address ?? '',
        cityCode: branch.cityCode ?? '',
        cityLabel: formatCity(branch.city),
        phone: branch.phone ?? '',
      })) ?? [],
  }
}
