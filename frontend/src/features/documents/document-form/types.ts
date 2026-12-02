import type { StockByWarehouse } from '@/features/products'

export type ScannedProductInfo = Record<
  string,
  {
    avgCost: number
    unitOfMeasure: 'unidad' | 'docena'
    availableToSell?: number
    stockByWarehouse?: StockByWarehouse[]
  }
>
