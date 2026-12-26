'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Check, Loader2 } from 'lucide-react'
import { toast } from 'sonner'

import { yoklamaKaydet } from '../actions'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  ATTENDANCE_ORDER,
  ATTENDANCE_STATUS,
  type AttendanceStatus,
} from '@/lib/attendance'
import { cn } from '@/lib/utils'

/** Geç/izinli özelliği kapalıyken sunulan durumlar. */
const BASIC_ORDER: AttendanceStatus[] = ['present', 'absent']

type Row = {
  studentId: string
  fullName: string
  status: AttendanceStatus
}

function initials(name: string): string {
  const p = name.trim().split(/\s+/).filter(Boolean)
  if (!p.length) return '?'
  return ((p[0]![0] ?? '') + (p.length > 1 ? p[p.length - 1]![0] : '')).toLocaleUpperCase('tr-TR')
}

/**
 * Yoklama alma formu. Herkes varsayılan "Geldi" gelir; öğretmen yalnızca
 * farklı olanları işaretler (hızlı akış). Durumlar tek "Kaydet" ile toplu
 * kaydedilir.
 */
export function YoklamaFormu({
  tenantSlug,
  sessionId,
  initialRows,
  extended,
}: {
  tenantSlug: string
  sessionId: string
  initialRows: Row[]
  /** `scheduling.attendance_extended`: geç ve izinli durumları. */
  extended: boolean
}) {
  const router = useRouter()
  const [rows, setRows] = useState<Row[]>(initialRows)
  const [isPending, startTransition] = useTransition()

  function setStatus(studentId: string, status: AttendanceStatus) {
    setRows((prev) => prev.map((r) => (r.studentId === studentId ? { ...r, status } : r)))
  }

  function setAll(status: AttendanceStatus) {
    setRows((prev) => prev.map((r) => ({ ...r, status })))
  }

  const counts = useMemo(() => {
    const c: Record<string, number> = { present: 0, absent: 0, late: 0, excused: 0 }
    for (const r of rows) c[r.status] = (c[r.status] ?? 0) + 1
    return c
  }, [rows])

  // Özellik kapalıyken geç/izinli seçilemez; daha önce girilmiş olanlar
  // yalnızca o öğrencinin satırında görünür kalır (veri gizlenir, silinmez).
  const order = extended ? ATTENDANCE_ORDER : BASIC_ORDER
  const initialStatus = useMemo(
    () => new Map(initialRows.map((r) => [r.studentId, r.status])),
    [initialRows],
  )
  function rowOrder(studentId: string): AttendanceStatus[] {
    if (extended) return ATTENDANCE_ORDER
    const first = initialStatus.get(studentId)
    return first && !BASIC_ORDER.includes(first) ? [...BASIC_ORDER, first] : BASIC_ORDER
  }

  function kaydet() {
    startTransition(async () => {
      const marks = rows.map((r) => ({ studentId: r.studentId, status: r.status }))
      const result = await yoklamaKaydet(tenantSlug, sessionId, JSON.stringify(marks))
      if (result.error) {
        toast.error(result.error)
      } else {
        toast.success('Yoklama kaydedildi.')
        router.push(`/${tenantSlug}/yoklama`)
      }
    })
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Özet + toplu işaretle */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg p-3 neu-inset-sm">
        <div className="flex flex-wrap gap-3 text-sm">
          {ATTENDANCE_ORDER.filter((s) => order.includes(s) || (counts[s] ?? 0) > 0).map((s) => (
            <span key={s} className={cn('inline-flex items-center gap-1.5', ATTENDANCE_STATUS[s].className)}>
              <span className="font-semibold tabular-nums">{counts[s] ?? 0}</span>
              {ATTENDANCE_STATUS[s].label}
            </span>
          ))}
        </div>
        <Button variant="outline" size="sm" onClick={() => setAll('present')}>
          Tümü geldi
        </Button>
      </div>

      {/* Öğrenci listesi */}
      <ul className="flex flex-col divide-y rounded-lg shadow-xs">
        {rows.map((r) => (
          <li key={r.studentId} className="flex items-center gap-3 p-2.5">
            <Avatar className="size-9">
              <AvatarFallback className="text-xs">{initials(r.fullName)}</AvatarFallback>
            </Avatar>
            <span className="min-w-0 flex-1 truncate text-sm font-medium">{r.fullName}</span>
            <div className="flex gap-1">
              {rowOrder(r.studentId).map((s) => {
                const meta = ATTENDANCE_STATUS[s]
                const active = r.status === s
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setStatus(r.studentId, s)}
                    className={cn(
                      'flex h-8 min-w-8 items-center justify-center rounded-md px-2 text-xs font-medium transition-colors shadow-xs',
                      active ? meta.activeClassName : 'border-border text-muted-foreground hover:bg-muted',
                    )}
                    aria-label={meta.label}
                    aria-pressed={active}
                  >
                    <span className="hidden sm:inline">{meta.label}</span>
                    <span className="sm:hidden">{meta.short}</span>
                  </button>
                )
              })}
            </div>
          </li>
        ))}
      </ul>

      <div className="sticky bottom-4 flex justify-end">
        <Button onClick={kaydet} disabled={isPending} size="lg" className="shadow-lg">
          {isPending ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
          Yoklamayı Kaydet
        </Button>
      </div>
    </div>
  )
}
