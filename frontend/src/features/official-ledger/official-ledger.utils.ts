export const formatQty = (quantity: number) => quantity.toLocaleString('es-CO')

export const formatSigned = (quantity: number) =>
  quantity > 0 ? `+${formatQty(quantity)}` : formatQty(quantity)
