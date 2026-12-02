import { api } from '@/lib/api'
import type { ApiResponse } from '@/lib/api'
import type {
  BrandOption,
  Gender,
  ProductCategory,
  ProductByCode,
  ProductListResponse,
  ProductLocationsResult,
  ProductRecord,
  CreateProductPayload,
  GetProductsParams,
} from './types'

export async function getProducts(params?: GetProductsParams): Promise<ProductListResponse> {
  const res = await api.get<ApiResponse<ProductListResponse>>('/products', {
    params,
  })
  return res.data.data
}

export async function getProductByCode(code: string): Promise<ProductByCode> {
  const res = await api.get<ApiResponse<ProductByCode>>(
    `/products/by-code/${encodeURIComponent(code)}`,
  )
  return res.data.data
}

export async function getProductLocationsByCode(code: string): Promise<ProductLocationsResult> {
  const res = await api.get<ApiResponse<ProductLocationsResult>>(
    `/products/by-code/${encodeURIComponent(code)}/locations`,
  )
  return res.data.data
}

export async function getBrands(): Promise<BrandOption[]> {
  const res = await api.get<ApiResponse<BrandOption[]>>('/products/brands')
  return res.data.data
}

export async function getGenders(): Promise<Gender[]> {
  const res = await api.get<ApiResponse<Gender[]>>('/products/genders')
  return res.data.data
}

export async function getCategories(): Promise<ProductCategory[]> {
  const res = await api.get<ApiResponse<ProductCategory[]>>('/products/categories')
  return res.data.data
}

export async function createProduct(payload: CreateProductPayload): Promise<ProductRecord> {
  const res = await api.post<ApiResponse<ProductRecord>>('/products', payload)
  return res.data.data
}

export async function updateProduct(
  id: string,
  payload: Partial<CreateProductPayload>,
): Promise<ProductRecord> {
  const res = await api.patch<ApiResponse<ProductRecord>>(`/products/${id}`, payload)
  return res.data.data
}

export async function deleteProduct(id: string): Promise<void> {
  await api.delete(`/products/${id}`)
}

export async function reactivateProduct(id: string): Promise<void> {
  await api.post(`/products/${id}/reactivate`)
}
