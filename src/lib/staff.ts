/** Personel modülü sabitleri. */
export const STAFF_TYPES = [
  { value: 'teacher', label: 'Öğretmen' },
  { value: 'admin', label: 'İdari' },
  { value: 'management', label: 'Yönetim' },
  { value: 'support', label: 'Destek' },
] as const

export const EMPLOYMENT_TYPES = [
  { value: 'full_time', label: 'Tam zamanlı' },
  { value: 'part_time', label: 'Yarı zamanlı' },
  { value: 'hourly', label: 'Saatlik' },
  { value: 'contract', label: 'Sözleşmeli' },
  { value: 'freelance', label: 'Serbest' },
] as const

export function staffTypeLabel(v: string): string {
  return STAFF_TYPES.find((s) => s.value === v)?.label ?? v
}
export function employmentTypeLabel(v: string): string {
  return EMPLOYMENT_TYPES.find((s) => s.value === v)?.label ?? v
}

export const STAFF_STATUS: Record<string, { label: string; className: string }> = {
  active: { label: 'Aktif', className: 'bg-primary/15 text-primary-accent border-primary/20' },
  on_leave: { label: 'İzinde', className: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-900' },
  left: { label: 'Ayrıldı', className: 'bg-muted text-muted-foreground border-border' },
}
export function staffStatusMeta(s: string) {
  return STAFF_STATUS[s] ?? { label: s, className: 'bg-muted text-muted-foreground border-border' }
}
