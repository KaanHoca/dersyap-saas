/** Kiracı statüsü görsel meta'sı — panelde rozet ve seçimlerde kullanılır. */
export const TENANT_STATUS: Record<string, { label: string; className: string }> = {
  trial: { label: 'Deneme', className: 'border-sky-500/20 bg-sky-500/10 text-sky-600 dark:text-sky-400' },
  active: { label: 'Aktif', className: 'border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' },
  past_due: { label: 'Ödeme gecikti', className: 'border-amber-500/20 bg-amber-500/10 text-amber-600 dark:text-amber-400' },
  suspended: { label: 'Askıda', className: 'border-rose-500/20 bg-rose-500/10 text-rose-600 dark:text-rose-400' },
  cancelled: { label: 'İptal', className: 'text-muted-foreground' },
}

export const TENANT_STATUS_OPTIONS = Object.entries(TENANT_STATUS).map(([value, m]) => ({
  value,
  label: m.label,
}))

export function statusMeta(status: string) {
  return TENANT_STATUS[status] ?? { label: status, className: 'text-muted-foreground' }
}
