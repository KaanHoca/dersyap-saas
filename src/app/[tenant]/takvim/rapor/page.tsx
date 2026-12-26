import Link from 'next/link'
import { notFound } from 'next/navigation'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { hasPermission, requireModuleContext, term } from '@/lib/auth/tenant-context'
import { formatCurrency, formatDate } from '@/lib/format'
import { addDaysToKey, istanbulDateKey } from '@/lib/schedule'
import { createClient } from '@/lib/supabase/server'
import { cn } from '@/lib/utils'

type Rapor = {
  totals: {
    sessions: number; completed: number; cancelled: number; late_cancel: number; makeup: number
    private_sessions: number; hours: number; lesson_revenue: number
  }
  cancel_by_party: Record<string, number>
  teacher_load: { name: string; hours: number; sessions: number; students: number }[]
  room_load: { name: string; hours: number; sessions: number }[]
  active_private_students: number
  pending_makeups: number
}

const PARTY: Record<string, string> = { student: 'Öğrenci', teacher: 'Öğretmen', institution: 'Kurum', unknown: 'Belirtilmemiş' }
const iso = /^\d{4}-\d{2}-\d{2}$/

export default async function DersRaporuPage({ params, searchParams }: PageProps<'/[tenant]/takvim/rapor'>) {
  const { tenant: slug } = await params
  const sp = await searchParams
  const context = await requireModuleContext(slug, 'scheduling')
  if (!hasPermission(context, 'reports.dashboard.read')) notFound()

  const today = istanbulDateKey(new Date())
  const monthStart = `${today.slice(0, 8)}01`
  const nextMonth = addDaysToKey(monthStart, 32).slice(0, 8) + '01'
  const from = typeof sp.bas === 'string' && iso.test(sp.bas) ? sp.bas : monthStart
  const to = typeof sp.bit === 'string' && iso.test(sp.bit) ? sp.bit : addDaysToKey(nextMonth, -1)
  const prevStart = addDaysToKey(monthStart, -1).slice(0, 8) + '01'

  const supabase = await createClient()
  const { data } = await supabase.rpc('get_lesson_report', { p_tenant_id: context.tenant.id, p_from: from, p_to: to })
  const r = data as unknown as Rapor | null
  if (!r) notFound()

  const t = r.totals
  const cancelRate = t.sessions + t.cancelled > 0 ? Math.round((t.cancelled / (t.sessions + t.cancelled)) * 100) : 0
  const maxTeacher = Math.max(1, ...r.teacher_load.map((x) => x.hours))
  const maxRoom = Math.max(1, ...r.room_load.map((x) => x.hours))

  const kartlar = [
    { label: 'Ders', value: t.sessions, hint: `${t.private_sessions} bireysel` },
    { label: 'Yapılan', value: t.completed, hint: `${t.hours} saat planlı` },
    { label: 'İptal', value: t.cancelled, hint: `%${cancelRate} · ${t.late_cancel} geç iptal` },
    { label: 'Telafi', value: t.makeup, hint: `${r.pending_makeups} bekleyen` },
    { label: 'Aktif bireysel öğrenci', value: r.active_private_students, hint: 'şu an' },
    { label: 'Ders başı gelir', value: formatCurrency(t.lesson_revenue), hint: 'ücreti tanımlı yapılan dersler' },
  ]

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Ders Raporu</h1>
          <p className="text-sm text-muted-foreground">{formatDate(from)} – {formatDate(to)}</p>
        </div>
        <form className="flex flex-wrap items-end gap-2 text-sm">
          <Link href={`/${slug}/takvim/rapor?bas=${prevStart}&bit=${addDaysToKey(monthStart, -1)}`} className="rounded-md px-2.5 py-1.5 shadow-xs">Geçen ay</Link>
          <Link href={`/${slug}/takvim/rapor`} className="rounded-md px-2.5 py-1.5 shadow-xs">Bu ay</Link>
          <input type="date" name="bas" defaultValue={from} className="h-8 rounded-md border border-input/70 bg-background px-2 neu-inset-sm" />
          <input type="date" name="bit" defaultValue={to} className="h-8 rounded-md border border-input/70 bg-background px-2 neu-inset-sm" />
          <button className="h-8 rounded-md bg-primary px-3 text-primary-foreground">Göster</button>
        </form>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {kartlar.map((k) => (
          <Card key={k.label}>
            <CardContent className="flex flex-col gap-1 py-4">
              <span className="text-xs text-muted-foreground">{k.label}</span>
              <span className="text-2xl font-semibold tabular-nums">{k.value}</span>
              <span className="text-xs text-muted-foreground">{k.hint}</span>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">Öğretmen doluluğu</CardTitle></CardHeader>
          <CardContent className="flex flex-col gap-3">
            {r.teacher_load.length === 0 && <p className="text-sm text-muted-foreground">Bu dönemde ders yok.</p>}
            {r.teacher_load.map((x) => (
              <Bar key={x.name} label={x.name} value={x.hours} max={maxTeacher} detail={`${x.hours} saat · ${x.sessions} ders · ${x.students} öğrenci`} />
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">{term(context, 'classroom', 'Derslik')} doluluğu</CardTitle></CardHeader>
          <CardContent className="flex flex-col gap-3">
            {r.room_load.length === 0 && <p className="text-sm text-muted-foreground">Odaya atanmış ders yok.</p>}
            {r.room_load.map((x) => (
              <Bar key={x.name} label={x.name} value={x.hours} max={maxRoom} detail={`${x.hours} saat · ${x.sessions} ders`} />
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">İptaller (iptal eden)</CardTitle></CardHeader>
          <CardContent className="flex flex-col gap-3">
            {Object.keys(r.cancel_by_party).length === 0 && <p className="text-sm text-muted-foreground">İptal yok.</p>}
            {Object.entries(r.cancel_by_party).map(([k, v]) => (
              <Bar key={k} label={PARTY[k] ?? k} value={v} max={Math.max(1, t.cancelled)} detail={`${v} ders`} tone="rose" />
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function Bar({ label, value, max, detail, tone }: { label: string; value: number; max: number; detail: string; tone?: 'rose' }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="truncate font-medium">{label}</span>
        <span className="shrink-0 text-xs text-muted-foreground">{detail}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted">
        <div className={cn('h-full rounded-full', tone === 'rose' ? 'bg-rose-500/70' : 'bg-primary')} style={{ width: `${Math.round((value / max) * 100)}%` }} />
      </div>
    </div>
  )
}
