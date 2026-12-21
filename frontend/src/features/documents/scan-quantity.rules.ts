const MAX_SCAN_QUANTITY = 9999

// Vacío vale 1; si no, solo enteros de 1 a 9.999: un código leído por error nunca pasa como cantidad
export function parseScanQuantity(text: string) {
  if (text.trim() === '') return 1
  if (!/^\d{1,4}$/.test(text)) return null
  const quantity = Number(text)
  return quantity >= 1 && quantity <= MAX_SCAN_QUANTITY ? quantity : null
}
