import type { ProductListItem } from './types'

// Las dos únicas bodegas que crea el seed son "Almacén" (tienda) y "Bodega" (bodega física).
export const getStockQuantity = (product: ProductListItem, warehouseName: string) =>
  product.stockByWarehouse.find((stock) => stock.warehouseName === warehouseName)?.quantity ?? 0

// Mismo número que muestran las ventas: la Bodega no cuenta hasta trasladarla al Almacén
export const getAvailableToSell = (product: ProductListItem) => product.availableToSell
