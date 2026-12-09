import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Clock, MapPin, UserRoundCheck } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { hasPermission, isModuleEnabled, requireTenantContext, term } from '@/lib/auth/tenant-context'
import { formatLongDate } from '@/lib/format'
import { hasFeature } from '@/lib/modules/features'
import { moduleSetting } from '@/lib/modules/settings'
import { formatSessionTime, formatTime, weekdayShort } from '@/lib/schedule'
import { createClient } from '@/lib/supabase/server'
import { cn } from '@/lib/utils'
import { BireyselSihirbaz } from './bireysel-sihirbaz'
import { sihirbazSecenekleri } from './secenekler'

type Row = {
  id: string
  name: string
  status: string
  lesson_fee: number | null
  primary_teacher_id: string | null
  courses: { subjects: { name: string; color: string | null } | null } | null
  staff: { full_name: string | null } | null
  classrooms: { name: string } | null
  enrollments: { id: string; status: string; frozen_until: string | null; students: { id: string; full_name: string | null } | null }[]
  session_series: { day_of_week: number; start_time: string; end_time: string; is_active: boolean }[]
}

const str = (v: string | string[] | undefined) => (typeof v === 'string' ? v : undefined)

export default async function BireyselPage({ params, searchParams }: PageProps<'/[tenant]/bireysel'>) {
  const { tenant: slug } = await params
  const sp = await searchParams
  const context = await requireTenantContext(slug)
  if (!hasPermission(context, 'scheduling.session.read') && !hasPermission(context, 'academics.enrollment.manage')) notFound()

  const canCreate = hasPermission(context, 'academics.enrollment.manage') && hasPermission(context, 'scheduling.session.manage')
  const showAll = str(sp.durum) === 'tum'
  const teacherFilter = str(sp.ogretmen)
  const q = (str(sp.q) ?? '').trim().toLocaleLowerCase('tr-TR')

  const supabase = await createClient()
  let query = supabase
    .from('class_groups')
    .select(
      'id, name, status, lesson_fee, primary_teacher_id, courses(subjects(name, color)), staff(full_name), classrooms(name), ' +
        'enrollments(id, status, frozen_until, students(id, full_name)), session_series(day_of_week, start_time, end_time, is_active)',
    )
    .eq('tenant_id', context.tenant.id)
    .eq('group_type', 'private')
    .is('deleted_at', null)
    .order('name')
  if (!showAll) query = query.in('status', ['planned', 'active'])
  if (teacherFilter) query = query.eq('primary_teacher_id', teacherFilter)

  const packagesOn = isModuleEnabled(context, 'lesson_packages') && hasPermission(context, 'lesson_packages.package.read')
  const [groupsRes, secenekler] = await Promise.all([
    query,
    canCreate ? sihirbazSecenekleri(supabase, context) : Promise.resolve(null),
  ])
  let rows = (groupsRes.data ?? []) as unknown as Row[]
  if (q) {
    rows = rows.filter((r) =>
      [r.name, r.staff?.full_name, ...r.enrollments.map((e) => e.students?.full_name)]
        .some((x) => (x ?? '').toLocaleLowerCase('tr-TR').includes(q)),
    )
  }

  const ids = rows.map((r) => r.id)
  const [nextRes, balancesRes] = await Promise.all([
    ids.length
      ? supabase.from('sessions').select('class_group_id, starts_at').in('class_group_id', ids)
          .eq('status', 'scheduled').gte('starts_at', new Date().toISOString()).order('starts_at').limit(1000)
      : Promise.resolve({ data: [] as { class_group_id: string; starts_at: string }[] }),
    packagesOn && ids.length
      ? supabase.rpc('package_balances', { p_tenant_id: context.tenant.id })
      : Promise.resolve({ data: [] as { class_group_id: string | null; student_id: string; remaining: number; effective_status: string }[] }),
  ])
  const nextBy = new Map<string, string>()
  for (const s of nextRes.data ?? []) if (!nextBy.has(s.class_group_id)) nextBy.set(s.class_group_id, s.starts_at)

  const threshold = packagesOn ? moduleSetting<number>(context, 'lesson_packages', 'low_balance_threshold') : 0
  const remainingFor = (groupId: string, studentId: string | undefined) => {
    if (!studentId) return null
    const list = (balancesRes.data ?? []).filter(
      (b) => b.student_id === studentId && b.effective_status === 'active' && (b.class_group_id === groupId || b.class_group_id === null),
    )
    if (!list.length) return null
    return list.reduce((a, b) => a + b.remaining, 0)
  }

  const subjectTerm = term(context, 'subject', 'Branş')
  const showRoom = hasFeature(context, 'academics.classrooms')
  const teachers = secenekler?.teachers ?? []

  const link = (patch: Record<string, string | null>) => {
    const p = new URLSearchParams()
    for (const [k, v] of Object.entries(sp)) if (typeof v === 'string') p.set(k, v)
    for (const [k, v] of Object.entries(patch)) {
      if (v === null) p.delete(k)
      else p.set(k, v)
    }
    const s = p.toString()
    return `/${slug}/bireysel${s ? `?${s}` : ''}`
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Bireysel Dersler</h1>
          <p className="text-sm text-muted-foreground">
            {rows.length > 0 ? `${rows.length} bireysel ders` : 'Henüz bireysel ders yok'}
          </p>
        </div>
        {canCreate && secenekler && <BireyselSihirbaz tenantSlug={slug} secenekler={secenekler} />}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Link href={link({ durum: null })} className={cn('rounded-md px-2.5 py-1', !showAll ? 'bg-muted font-medium' : 'text-muted-foreground')}>Aktif</Link>
        <Link href={link({ durum: 'tum' })} className={cn('rounded-md px-2.5 py-1', showAll ? 'bg-muted font-medium' : 'text-muted-foreground')}>Tümü</Link>
        {teachers.length > 0 && <span className="mx-1 h-4 w-px bg-border" />}
        {teachers.length > 0 && (
          <Link href={link({ ogretmen: null })} className={cn('rounded-md px-2.5 py-1', !teacherFilter ? 'bg-muted font-medium' : 'text-muted-foreground')}>Tüm öğretmenler</Link>
        )}
        {teachers.map((t) => (
          <Link key={t.id} href={link({ ogretmen: t.id })} className={cn('rounded-md px-2.5 py-1', teacherFilter === t.id ? 'bg-muted font-medium' : 'text-muted-foreground')}>
            {t.name}
          </Link>
        ))}
        <form className="ml-auto" action={`/${slug}/bireysel`}>
          {showAll && <input type="hidden" name="durum" value="tum" />}
          {teacherFilter && <input type="hidden" name="ogretmen" value={teacherFilter} />}
          <input
            name="q"
            defaultValue={str(sp.q) ?? ''}
            placeholder="Öğrenci ara…"
            className="h-8 w-48 rounded-md border bg-background px-2.5 text-sm shadow-xs"
          />
        </form>
      </div>

      {rows.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-muted/20 py-16 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground shadow-sm ring-1 ring-border">
            <UserRoundCheck className="size-6" />
          </span>
          <p className="font-medium">Bireysel ders bulunamadı</p>
          <p className="max-w-md text-sm text-muted-foreground">
            Öğrenci, {subjectTerm.toLocaleLowerCase('tr-TR')}, öğretmen ve haftalık saati seçerek birebir ders kaydı açın;
            dersler takvime otomatik yerleşir.
          </p>
          {canCreate && secenekler && <BireyselSihirbaz tenantSlug={slug} secenekler={secenekler} />}
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border shadow-xs">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40">
                <TableHead>Öğrenci</TableHead>
                <TableHead className="hidden md:table-cell">Öğretmen</TableHead>
                <TableHead>Haftalık saat</TableHead>
                <TableHead className="hidden lg:table-cell">Sonraki ders</TableHead>
                {packagesOn && <TableHead className="text-center">Kalan hak</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => {
                const enr = r.enrollments.find((e) => e.status === 'active' || e.status === 'frozen') ?? r.enrollments[0]
                const student = enr?.students
                const series = r.session_series.filter((s) => s.is_active)
                const next = nextBy.get(r.id)
                const remaining = remainingFor(r.id, student?.id)
                return (
                  <TableRow key={r.id}>
                    <TableCell>
                      <Link href={`/${slug}/bireysel/${r.id}`} className="flex items-center gap-2.5 hover:text-primary-accent">
                        <span className="size-8 shrink-0 rounded-md" style={{ backgroundColor: r.courses?.subjects?.color ?? 'var(--muted)' }} />
                        <div className="min-w-0">
                          <div className="truncate font-medium">{student?.full_name ?? r.name}</div>
                          <div className="truncate text-xs text-muted-foreground">
                            {r.courses?.subjects?.name ?? '—'}
                            {enr?.status === 'frozen' && ' · Dondurulmuş'}
                            {r.status === 'completed' && ' · Tamamlandı'}
                          </div>
                        </div>
                      </Link>
                    </TableCell>
                    <TableCell className="hidden text-sm md:table-cell">{r.staff?.full_name ?? '—'}</TableCell>
                    <TableCell>
                      {series.length === 0 ? (
                        <span className="text-sm text-muted-foreground">—</span>
                      ) : (
                        <div className="flex flex-col gap-0.5 text-sm">
                          {series.map((s, i) => (
                            <span key={i} className="inline-flex items-center gap-1.5">
                              <Clock className="size-3.5 text-muted-foreground" />
                              {weekdayShort(s.day_of_week)} {formatTime(s.start_time)}–{formatTime(s.end_time)}
                            </span>
                          ))}
                          {showRoom && r.classrooms?.name && (
                            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                              <MapPin className="size-3" />{r.classrooms.name}
                            </span>
                          )}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="hidden text-sm lg:table-cell">
                      {next ? `${formatLongDate(next)} ${formatSessionTime(next)}` : <span className="text-muted-foreground">—</span>}
                    </TableCell>
                    {packagesOn && (
                      <TableCell className="text-center">
                        {remaining === null ? (
                          <span className="text-xs text-muted-foreground">Paket yok</span>
                        ) : (
                          <Badge
                            variant="outline"
                            className={cn(
                              'tabular-nums',
                              remaining <= 0
                                ? 'text-muted-foreground'
                                : remaining <= threshold
                                  ? 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                                  : 'border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
                            )}
                          >
                            {remaining}
                          </Badge>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
