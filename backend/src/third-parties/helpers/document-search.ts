// El NIT se guarda sin dígito: se quita un "-n" final antes de quitar puntos, espacios y guiones
export function normalizeDocumentSearch(search: string): string {
  return search
    .trim()
    .replace(/\s*-\s*\d$/, '')
    .replace(/[\s.-]/g, '');
}
