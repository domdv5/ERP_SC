const numberFormatter = new Intl.NumberFormat('es-CO')
const compactFormatter = new Intl.NumberFormat('es-CO', {
  notation: 'compact',
  maximumFractionDigits: 1,
})

export const formatNumber = (value: number) => numberFormatter.format(value)

export const formatCompact = (value: number) => compactFormatter.format(value)

export function formatShortDay(iso: string): string {
  return new Date(`${iso}T00:00:00Z`)
    .toLocaleDateString('es-CO', { day: 'numeric', month: 'short', timeZone: 'UTC' })
    .replace('.', '')
}

export function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}
