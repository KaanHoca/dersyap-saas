/** Yoklama durumları — etiket, renk ve kısa gösterim. */
export type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused'

export const ATTENDANCE_STATUS: Record<
  AttendanceStatus,
  { label: string; short: string; className: string; activeClassName: string }
> = {
  present: {
    label: 'Geldi',
    short: 'G',
    className: 'text-emerald-700 dark:text-emerald-300',
    activeClassName: 'bg-emerald-600 text-white border-emerald-600',
  },
  absent: {
    label: 'Gelmedi',
    short: 'Y',
    className: 'text-rose-700 dark:text-rose-300',
    activeClassName: 'bg-rose-600 text-white border-rose-600',
  },
  late: {
    label: 'Geç',
    short: 'Gç',
    className: 'text-amber-700 dark:text-amber-300',
    activeClassName: 'bg-amber-500 text-white border-amber-500',
  },
  excused: {
    label: 'İzinli',
    short: 'İ',
    className: 'text-sky-700 dark:text-sky-300',
    activeClassName: 'bg-sky-600 text-white border-sky-600',
  },
}

export const ATTENDANCE_ORDER: AttendanceStatus[] = ['present', 'late', 'absent', 'excused']
