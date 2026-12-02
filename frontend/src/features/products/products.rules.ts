import type { ProductListItem } from './types'

// Las dos únicas bodegas que crea el seed son "Almacén" (tienda) y "Bodega" (bodega física).
export const getStockQuantity = (product: ProductListItem, warehouseName: string) =>
  product.stockByWarehouse.find((stock) => stock.warehouseName === warehouseName)?.quantity ?? 0
