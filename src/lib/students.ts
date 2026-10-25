/**
 * Öğrenci modülü paylaşılan sabitleri.
 *
 * Durum etiketleri ve renkleri tek yerde: liste, detay ve form aynı sözlüğü
 * kullanır, böylece bir durum eklendiğinde üç ekranı ayrı ayrı güncellemek
 * gerekmez.
 */

export type StudentStatus =
  | 'active'
  | 'passive'
  | 'graduated'
  | 'left'
  | 'prospect'

type StatusMeta = {
  label: string
  /** Badge için Tailwind sınıfları. Temayla uyumlu, açık/koyu modda çalışır. */
  className: string
}

export const STUDENT_STATUS: Record<StudentStatus, StatusMeta> = {
  active: {
    label: 'Aktif',
    className:
      'bg-primary/15 text-primary-accent border-primary/20',
  },
  prospect: {
    label: 'Aday',
    className:
      'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-900',
  },
  passive: {
    label: 'Pasif',
    className:
      'bg-muted text-muted-foreground border-border',
  },
  graduated: {
    label: 'Mezun',
    className:
      'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-200 dark:border-emerald-900',
  },
  left: {
    label: 'Ayrıldı',
    className:
      'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-200 dark:border-rose-900',
  },
}

export const STUDENT_STATUS_OPTIONS = (
  Object.entries(STUDENT_STATUS) as [StudentStatus, StatusMeta][]
).map(([value, meta]) => ({ value, label: meta.label }))

export function studentStatusMeta(status: string): StatusMeta {
  return (
    STUDENT_STATUS[status as StudentStatus] ?? {
      label: status,
      className: 'bg-muted text-muted-foreground border-border',
    }
  )
}

/** Öğrencinin kuruma nereden geldiği — pazarlama geri dönüşünü ölçmek için. */
export const STUDENT_SOURCES = [
  'Tavsiye',
  'Sosyal medya',
  'Tabela / yakın çevre',
  'İnternet araması',
  'Broşür / ilan',
  'Eski öğrenci',
  'Diğer',
] as const

export const GUARDIAN_RELATIONSHIPS = [
  { value: 'mother', label: 'Anne' },
  { value: 'father', label: 'Baba' },
  { value: 'parent', label: 'Veli' },
  { value: 'grandparent', label: 'Büyükanne / Büyükbaba' },
  { value: 'sibling', label: 'Kardeş' },
  { value: 'legal_guardian', label: 'Yasal vasi' },
  { value: 'self', label: 'Kendisi' },
  { value: 'other', label: 'Diğer' },
] as const

export const GRADE_LEVELS = [
  'Okul öncesi',
  '1. sınıf', '2. sınıf', '3. sınıf', '4. sınıf',
  '5. sınıf', '6. sınıf', '7. sınıf', '8. sınıf',
  '9. sınıf', '10. sınıf', '11. sınıf', '12. sınıf',
  'Mezun', 'Üniversite', 'Yetişkin',
] as const

// --- Sınıf/grup durumları ----------------------------------------------------

export type ClassGroupStatus = 'planned' | 'active' | 'completed' | 'cancelled'

export const CLASS_GROUP_STATUS: Record<ClassGroupStatus, { label: string; className: string }> = {
  planned: {
    label: 'Planlandı',
    className: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-900',
  },
  active: {
    label: 'Aktif',
    className: 'bg-primary/15 text-primary-accent border-primary/20',
  },
  completed: {
    label: 'Tamamlandı',
    className: 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-200 dark:border-emerald-900',
  },
  cancelled: {
    label: 'İptal',
    className: 'bg-muted text-muted-foreground border-border',
  },
}

export const CLASS_GROUP_STATUS_OPTIONS = (
  Object.entries(CLASS_GROUP_STATUS) as [ClassGroupStatus, { label: string; className: string }][]
).map(([value, meta]) => ({ value, label: meta.label }))

export function classGroupStatusMeta(status: string) {
  return (
    CLASS_GROUP_STATUS[status as ClassGroupStatus] ?? {
      label: status,
      className: 'bg-muted text-muted-foreground border-border',
    }
  )
}
