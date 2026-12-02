export type {
  BrandOption,
  Gender,
  ProductBrand,
  ProductByCode,
  ProductCategory,
  ProductDetail,
  ProductListItem,
  ProductListMeta,
  ProductListResponse,
  ProductLocation,
  ProductLocationsResult,
  ProductRecord,
  StockByWarehouse,
  UnitOfMeasure,
} from '@contracts/products'

export interface GetProductsParams {
  page?: number
  limit?: number
  search?: string
  active?: boolean
  categoryId?: string
  brandId?: string
  genderId?: string
  // Filtra por proveedor (a través de sus marcas activas). Se usa en compras y devoluciones
  // para limitar el buscador de producto a las marcas del proveedor elegido en el documento.
  supplierId?: string
}

export interface CreateProductPayload {
  code: string
  description: string
  brandId: string
  genderId: string
  categoryId: string
  salePrice: number
  minSalePrice: number
  legacyCode?: string
  unitOfMeasure?: 'unidad' | 'docena'
}
