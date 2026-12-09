export const TUR_ETIKETLERI: Record<string, string> = {
  concert: 'Konser',
  recital: 'Resital',
  workshop: 'Atölye',
  exam_day: 'Sınav günü',
  other: 'Diğer',
}

export const DURUM_ETIKETLERI: Record<string, string> = {
  planned: 'Planlandı',
  completed: 'Tamamlandı',
  cancelled: 'İptal',
}

export const DURUM_RENKLERI: Record<string, string> = {
  planned: 'border-sky-500/20 bg-sky-500/10 text-sky-600 dark:text-sky-400',
  completed: 'border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  cancelled: 'border-rose-500/20 bg-rose-500/10 text-rose-600 dark:text-rose-400',
}
