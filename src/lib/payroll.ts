/** Öğretmen ücret oranı türleri. */
export const RATE_TYPES: { value: string; label: string; unit: string }[] = [
  { value: 'per_session', label: 'Ders başı', unit: '/ ders' },
  { value: 'hourly', label: 'Saatlik', unit: '/ saat' },
  { value: 'monthly', label: 'Aylık maaş', unit: '/ ay' },
]
export function rateTypeLabel(v: string): string {
  return RATE_TYPES.find((t) => t.value === v)?.label ?? v
}
export function rateTypeUnit(v: string): string {
  return RATE_TYPES.find((t) => t.value === v)?.unit ?? ''
}
