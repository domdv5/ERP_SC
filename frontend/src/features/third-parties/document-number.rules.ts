// Misma fórmula que backend/src/third-parties/helpers/document-number.ts: si cambia una, cambiar la otra
const DIAN_WEIGHTS = [3, 7, 13, 17, 19, 23, 29, 37, 41, 43, 47, 53, 59, 67, 71]

export function calculateVerificationDigit(nit: string): number {
  const remainder =
    nit
      .split('')
      .reverse()
      .reduce((sum, digit, index) => sum + Number(digit) * DIAN_WEIGHTS[index], 0) % 11
  return remainder > 1 ? 11 - remainder : remainder
}

export function calculateTypedVerificationDigit(typedNumber: string): number | null {
  const nit = typedNumber.split('-')[0].replace(/\D/g, '')
  if (!nit || nit.length > DIAN_WEIGHTS.length) return null
  return calculateVerificationDigit(nit)
}

export function formatDocumentNumber(documentType: string, documentNumber: string): string {
  // Un NIT viejo puede seguir guardado con su dígito hasta correr el script de limpieza
  if (documentType !== 'NIT' || !/^\d+$/.test(documentNumber)) return documentNumber
  return `${documentNumber}-${calculateVerificationDigit(documentNumber)}`
}
