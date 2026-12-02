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
  const response = await api.get<ApiResponse<ProductListResponse>>('/products', {
    params,
  })
  return response.data.data
}

export async function getProductByCode(code: string): Promise<ProductByCode> {
  const response = await api.get<ApiResponse<ProductByCode>>(
    `/products/by-code/${encodeURIComponent(code)}`,
  )
  return response.data.data
}

export async function getProductLocationsByCode(code: string): Promise<ProductLocationsResult> {
  const response = await api.get<ApiResponse<ProductLocationsResult>>(
    `/products/by-code/${encodeURIComponent(code)}/locations`,
  )
  return response.data.data
}

export async function getBrands(): Promise<BrandOption[]> {
  const response = await api.get<ApiResponse<BrandOption[]>>('/products/brands')
  return response.data.data
}

export async function getGenders(): Promise<Gender[]> {
  const response = await api.get<ApiResponse<Gender[]>>('/products/genders')
  return response.data.data
}

export async function getCategories(): Promise<ProductCategory[]> {
  const response = await api.get<ApiResponse<ProductCategory[]>>('/products/categories')
  return response.data.data
}

export async function createProduct(payload: CreateProductPayload): Promise<ProductRecord> {
  const response = await api.post<ApiResponse<ProductRecord>>('/products', payload)
  return response.data.data
}

export async function updateProduct(
  id: string,
  payload: Partial<CreateProductPayload>,
): Promise<ProductRecord> {
  const response = await api.patch<ApiResponse<ProductRecord>>(`/products/${id}`, payload)
  return response.data.data
}

export async function deleteProduct(id: string): Promise<void> {
  await api.delete(`/products/${id}`)
}

export async function reactivateProduct(id: string): Promise<void> {
  await api.post(`/products/${id}/reactivate`)
}
