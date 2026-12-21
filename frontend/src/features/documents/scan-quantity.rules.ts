const MAX_SCAN_QUANTITY = 9999

// Solo enteros de 1 a 9.999: un código leído por error en el campo nunca pasa como cantidad
export function parseScanQuantity(text: string) {
  if (!/^\d{1,4}$/.test(text)) return null
  const quantity = Number(text)
  return quantity >= 1 && quantity <= MAX_SCAN_QUANTITY ? quantity : null
}
