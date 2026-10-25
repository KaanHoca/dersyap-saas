/** Aday (lead) satış hunisi durumları — etiket, renk ve sıra. */
export const LEAD_STATUS: Record<string, { label: string; className: string; order: number }> = {
  new:         { label: 'Yeni',          className: 'border-sky-500/20 bg-sky-500/10 text-sky-600 dark:text-sky-400', order: 1 },
  contacted:   { label: 'Görüşüldü',     className: 'border-violet-500/20 bg-violet-500/10 text-violet-600 dark:text-violet-400', order: 2 },
  trial:       { label: 'Deneme dersi',  className: 'border-amber-500/20 bg-amber-500/10 text-amber-600 dark:text-amber-400', order: 3 },
  negotiation: { label: 'Pazarlık',      className: 'border-orange-500/20 bg-orange-500/10 text-orange-600 dark:text-orange-400', order: 4 },
  won:         { label: 'Kazanıldı',     className: 'border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400', order: 5 },
  lost:        { label: 'Kaybedildi',    className: 'text-muted-foreground', order: 6 },
}

export const LEAD_STATUS_OPTIONS = Object.entries(LEAD_STATUS)
  .sort((a, b) => a[1].order - b[1].order)
  .map(([value, m]) => ({ value, label: m.label }))

export function leadStatusMeta(status: string) {
  return LEAD_STATUS[status] ?? { label: status, className: 'text-muted-foreground', order: 99 }
}
