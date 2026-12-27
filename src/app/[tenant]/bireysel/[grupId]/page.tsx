import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, CalendarClock, Clock, MapPin, Package, Repeat2, UserRound } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { ButtonLink } from '@/components/ui/button-link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { hasPermission, isModuleEnabled, requireTenantContext, term } from '@/lib/auth/tenant-context'
import { ATTENDANCE_STATUS, type AttendanceStatus } from '@/lib/attendance'
import { formatCurrency, formatDate, formatLongDate } from '@/lib/format'
import { hasFeature } from '@/lib/modules/features'
import { moduleSetting } from '@/lib/modules/settings'
import { formatSessionTime, formatTime, istanbulDateKey, weekdayLabel } from '@/lib/schedule'
import { createClient } from '@/lib/supabase/server'
import { cn } from '@/lib/utils'
import { DersEkleButonu, DersIslemMenusu, TelafiButonu } from '../../takvim/_ders/ders-islemleri'
import { dersSecenekleri } from '../../takvim/_ders/secenekler'
import {
  BilgiDuzenleDialog,
  DondurDialog,
  DondurmaKaldir,
  IleriUret,
  KayitBitirDialog,
  SaatDegistirDialog,
} from './aksiyonlar'

type Grup = {
  id: string
  name: string
  status: string
  lesson_fee: number | null
  start_date: string | null
  end_date: string | null
  courses: { name: string; subjects: { name: string; color: string | null } | null } | null
  staff: { full_name: string | null } | null
  classrooms: { name: string } | null
}
type Ders = {
  id: string
  starts_at: string
  ends_at: string
  status: string
  topic: string | null
  is_makeup: boolean
  is_late_cancel: boolean
  cancelled_by_party: string | null
  teacher_id: string | null
  classroom_id: string | null
  class_group_id: string
}

const PARTY: Record<string, string> = { student: 'Öğrenci', teacher: 'Öğretmen', institution: 'Kurum' }

export default async function BireyselDetayPage({ params }: PageProps<'/[tenant]/bireysel/[grupId]'>) {
  const { tenant: slug, grupId } = await params
  const context = await requireTenantContext(slug)
  if (!hasPermission(context, 'scheduling.session.read') && !hasPermission(context, 'academics.enrollment.manage')) notFound()

  const supabase = await createClient()
  const { data } = await supabase
    .from('class_groups')
    .select('id, name, status, lesson_fee, start_date, end_date, courses(name, subjects(name, color)), staff(full_name), classrooms(name)')
    .eq('id', grupId)
    .eq('tenant_id', context.tenant.id)
    .eq('group_type', 'private')
    .is('deleted_at', null)
    .maybeSingle()
  const grup = data as unknown as Grup | null
  if (!grup) notFound()

  const nowIso = new Date().toISOString()
  const today = istanbulDateKey(new Date())
  const packagesOn = isModuleEnabled(context, 'lesson_packages') && hasPermission(context, 'lesson_packages.package.read')
  const makeupOn = hasFeature(context, 'scheduling.makeup')
  const standartUcret = hasFeature(context, 'lesson_packages.pay_per_lesson')
    ? Number(moduleSetting<number>(context, 'lesson_packages', 'default_lesson_fee')) || null
    : null

  const [enrRes, seriesRes, upcomingRes, pastRes, secenekler, makeupsRes] = await Promise.all([
    supabase.from('enrollments')
      .select('id, status, enrolled_at, left_at, frozen_from, frozen_until, leave_reason, students(id, full_name, phone)')
      .eq('class_group_id', grupId).order('enrolled_at', { ascending: false }),
    supabase.from('session_series')
      .select('id, day_of_week, start_time, end_time, teacher_id, classroom_id, valid_from, valid_until, staff(full_name), classrooms(name)')
      .eq('class_group_id', grupId).eq('is_active', true).order('day_of_week'),
    supabase.from('sessions')
      .select('id, starts_at, ends_at, status, topic, is_makeup, is_late_cancel, cancelled_by_party, teacher_id, classroom_id, class_group_id')
      .eq('class_group_id', grupId).gte('starts_at', nowIso).order('starts_at').limit(10),
    supabase.from('sessions')
      .select('id, starts_at, ends_at, status, topic, is_makeup, is_late_cancel, cancelled_by_party, teacher_id, classroom_id, class_group_id')
      .eq('class_group_id', grupId).lt('starts_at', nowIso).order('starts_at', { ascending: false }).limit(12),
    dersSecenekleri(supabase, context),
    makeupOn ? supabase.rpc('pending_makeups', { p_tenant_id: context.tenant.id }) : Promise.resolve({ data: [] }),
  ])

  const enrollments = (enrRes.data ?? []) as unknown as {
    id: string; status: string; enrolled_at: string; left_at: string | null; frozen_from: string | null; frozen_until: string | null
    leave_reason: string | null; students: { id: string; full_name: string | null; phone: string | null } | null
  }[]
  const enr = enrollments.find((e) => e.status === 'active' || e.status === 'frozen') ?? enrollments[0]
  const student = enr?.students ?? null
  const series = (seriesRes.data ?? []) as unknown as {
    id: string; day_of_week: number; start_time: string; end_time: string; teacher_id: string | null; classroom_id: string | null
    valid_from: string; valid_until: string | null; staff: { full_name: string | null } | null; classrooms: { name: string } | null
  }[]
  const upcoming = (upcomingRes.data ?? []) as Ders[]
  const past = (pastRes.data ?? []) as Ders[]
  const pendingMakeups = ((makeupsRes.data ?? []) as { session_id: string; class_group_id: string; starts_at: string; ends_at: string; teacher_id: string | null; cancelled_by_party: string | null; makeup_deadline: string }[])
    .filter((m) => m.class_group_id === grupId)

  const [attRes, balRes] = await Promise.all([
    past.length && student
      ? supabase.from('attendance').select('session_id, status').in('session_id', past.map((p) => p.id)).eq('student_id', student.id)
      : Promise.resolve({ data: [] as { session_id: string; status: string }[] }),
    packagesOn && student
      ? supabase.rpc('package_balances', { p_tenant_id: context.tenant.id, p_student_id: student.id })
      : Promise.resolve({ data: [] }),
  ])
  const att = new Map((attRes.data ?? []).map((a) => [a.session_id, a.status as AttendanceStatus]))
  const packages = ((balRes.data ?? []) as {
    id: string; class_group_id: string | null; name: string; lesson_count: number; used: number; remaining: number
    expires_on: string | null; days_left: number | null; effective_status: string
  }[]).filter((p) => p.class_group_id === grupId || p.class_group_id === null)
  const threshold = packagesOn ? moduleSetting<number>(context, 'lesson_packages', 'low_balance_threshold') : 0

  const canManage = hasPermission(context, 'academics.enrollment.manage') && hasPermission(context, 'scheduling.session.manage')
  const canSessions = hasPermission(context, 'scheduling.session.manage')
  const active = enr && (enr.status === 'active' || enr.status === 'frozen') && grup.status !== 'completed'
  const minutes = series[0] ? (() => {
    const [a, b] = [series[0].start_time, series[0].end_time].map((t) => { const [h, m] = t.split(':').map(Number); return h! * 60 + m! })
    return b! - a!
  })() : 45

  const toOzet = (d: Ders) => ({
    id: d.id, starts_at: d.starts_at, ends_at: d.ends_at, status: d.status,
    teacher_id: d.teacher_id, classroom_id: d.classroom_id, class_group_id: d.class_group_id,
  })

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <ButtonLink href={`/${slug}/bireysel`} variant="ghost" size="icon-sm" aria-label="Listeye dön">
            <ArrowLeft className="size-4" />
          </ButtonLink>
          <span className="size-10 shrink-0 rounded-lg" style={{ backgroundColor: grup.courses?.subjects?.color ?? 'var(--muted)' }} aria-hidden />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold">{student?.full_name ?? grup.name}</h1>
              {enr?.status === 'frozen' && <Badge variant="outline" className="border-sky-500/20 bg-sky-500/10 text-sky-700">Dondurulmuş</Badge>}
              {grup.status === 'completed' && <Badge variant="outline">Tamamlandı</Badge>}
              {canManage && <BilgiDuzenleDialog tenantSlug={slug} grupId={grupId} name={grup.name} lessonFee={grup.lesson_fee} standartUcret={standartUcret} />}
            </div>
            <p className="text-sm text-muted-foreground">
              {grup.courses?.subjects?.name ?? term(context, 'subject', 'Branş')} · {grup.staff?.full_name ?? 'Öğretmen yok'}
              {grup.lesson_fee !== null
                ? ` · ders başı ${formatCurrency(grup.lesson_fee)}`
                : standartUcret && ` · ders başı ${formatCurrency(standartUcret)} (standart)`}
              {student && (
                <> · <Link href={`/${slug}/ogrenciler/${student.id}`} className="underline-offset-4 hover:underline">öğrenci kartı</Link></>
              )}
            </p>
          </div>
        </div>
        {canManage && active && enr && (
          <div className="flex flex-wrap items-center gap-2">
            {canSessions && <DersEkleButonu tenantSlug={slug} classGroupId={grupId} secenekler={secenekler} defaultMinutes={minutes} />}
            {hasFeature(context, 'academics.enrollment_freeze') && (
              enr.status === 'frozen'
                ? <DondurmaKaldir tenantSlug={slug} grupId={grupId} enrollmentId={enr.id} />
                : <DondurDialog tenantSlug={slug} grupId={grupId} enrollmentId={enr.id} today={today} />
            )}
            <KayitBitirDialog tenantSlug={slug} grupId={grupId} enrollmentId={enr.id} today={today} />
          </div>
        )}
      </div>

      {enr?.status === 'frozen' && (
        <div className="rounded-lg border border-sky-500/20 bg-sky-500/5 p-3 text-sm">
          Kayıt {formatDate(enr.frozen_from)} – {formatDate(enr.frozen_until)} arasında donduruldu; bu aralıkta ders yok.
        </div>
      )}
      {enr?.status === 'left' && (
        <div className="rounded-lg p-3 text-sm neu-inset-sm">
          Kayıt {formatDate(enr.left_at)} tarihinde sonlandı{enr.leave_reason ? ` (${enr.leave_reason})` : ''}.
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="flex flex-col gap-5 lg:col-span-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <CardTitle className="text-base">Yaklaşan dersler</CardTitle>
              {canManage && active && <IleriUret tenantSlug={slug} grupId={grupId} />}
            </CardHeader>
            <CardContent>
              {upcoming.length === 0 ? (
                <p className="py-4 text-center text-sm text-muted-foreground">Planlı ders yok.</p>
              ) : (
                <ul className="flex flex-col divide-y">
                  {upcoming.map((d) => (
                    <DersSatiri key={d.id} slug={slug} d={d}>
                      {canSessions && <DersIslemMenusu tenantSlug={slug} ders={toOzet(d)} secenekler={secenekler} />}
                    </DersSatiri>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Geçmiş dersler</CardTitle></CardHeader>
            <CardContent>
              {past.length === 0 ? (
                <p className="py-4 text-center text-sm text-muted-foreground">Henüz geçmiş ders yok.</p>
              ) : (
                <ul className="flex flex-col divide-y">
                  {past.map((d) => {
                    const a = att.get(d.id)
                    return (
                      <DersSatiri key={d.id} slug={slug} d={d}>
                        {a && <span className={cn('text-xs font-medium', ATTENDANCE_STATUS[a].className)}>{ATTENDANCE_STATUS[a].label}</span>}
                        {!a && d.status === 'scheduled' && <span className="text-xs text-amber-600">Yoklama yok</span>}
                        {canSessions && d.status === 'cancelled' && <DersIslemMenusu tenantSlug={slug} ders={toOzet(d)} secenekler={secenekler} />}
                      </DersSatiri>
                    )
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="flex flex-col gap-5">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <CardTitle className="text-base">Haftalık saat</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {series.length === 0 ? (
                <p className="text-sm text-muted-foreground">Aktif haftalık saat yok.</p>
              ) : (
                series.map((s) => (
                  <div key={s.id} className="flex flex-col gap-2 rounded-lg p-3 shadow-xs">
                    <div className="flex items-center gap-2 font-medium">
                      <Clock className="size-4 text-muted-foreground" />
                      {weekdayLabel(s.day_of_week)} {formatTime(s.start_time)}–{formatTime(s.end_time)}
                    </div>
                    <div className="flex flex-col gap-1 text-xs text-muted-foreground">
                      {s.staff?.full_name && <span className="inline-flex items-center gap-1"><UserRound className="size-3" />{s.staff.full_name}</span>}
                      {s.classrooms?.name && <span className="inline-flex items-center gap-1"><MapPin className="size-3" />{s.classrooms.name}</span>}
                      <span>{formatDate(s.valid_from)} itibarıyla{s.valid_until ? ` · ${formatDate(s.valid_until)} bitiş` : ''}</span>
                    </div>
                    {canManage && active && (
                      <SaatDegistirDialog
                        tenantSlug={slug}
                        grupId={grupId}
                        series={s}
                        teachers={secenekler.teachers}
                        classrooms={secenekler.classrooms}
                        showClassroom={secenekler.showClassroom}
                        roomTerm={secenekler.roomTerm}
                        today={today}
                      />
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {makeupOn && pendingMakeups.length > 0 && (
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2 text-base"><CalendarClock className="size-4" />Telafi bekleyen</CardTitle></CardHeader>
              <CardContent className="flex flex-col gap-3">
                {pendingMakeups.map((m) => (
                  <div key={m.session_id} className="flex flex-col gap-2 text-sm">
                    <div>
                      {formatLongDate(m.starts_at)} {formatSessionTime(m.starts_at)}
                      <span className="text-muted-foreground"> · {PARTY[m.cancelled_by_party ?? ''] ?? '—'} iptali · son {formatDate(m.makeup_deadline)}</span>
                    </div>
                    {canSessions && (
                      <TelafiButonu
                        tenantSlug={slug}
                        ders={{ id: m.session_id, starts_at: m.starts_at, ends_at: m.ends_at, status: 'cancelled', teacher_id: m.teacher_id, classroom_id: null, class_group_id: grupId }}
                        secenekler={secenekler}
                      />
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {packagesOn && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <CardTitle className="flex items-center gap-2 text-base"><Package className="size-4" />Paketler</CardTitle>
                <Link href={`/${slug}/paketler`} className="text-xs font-medium text-primary-accent underline-offset-4 hover:underline">Paket sat</Link>
              </CardHeader>
              <CardContent className="flex flex-col gap-2">
                {packages.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Paket yok.</p>
                ) : (
                  packages.map((p) => (
                    <div key={p.id} className="flex items-center gap-2 text-sm">
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium">{p.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {p.used}/{p.lesson_count} kullanıldı
                          {p.expires_on && ` · son ${formatDate(p.expires_on)}`}
                        </div>
                      </div>
                      <Badge
                        variant="outline"
                        className={cn(
                          'tabular-nums',
                          p.effective_status !== 'active'
                            ? 'text-muted-foreground'
                            : p.remaining <= threshold
                              ? 'border-amber-500/30 bg-amber-500/10 text-amber-700'
                              : 'border-emerald-500/20 bg-emerald-500/10 text-emerald-700',
                        )}
                      >
                        {p.effective_status === 'expired' ? 'Süresi doldu' : p.effective_status === 'cancelled' ? 'İptal' : `Kalan ${p.remaining}`}
                      </Badge>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}

function DersSatiri({ slug, d, children }: { slug: string; d: Ders; children?: React.ReactNode }) {
  const cancelled = d.status === 'cancelled'
  return (
    <li className="flex items-center gap-3 py-2 first:pt-0 last:pb-0">
      <Link href={`/${slug}/takvim/${d.id}`} className="min-w-0 flex-1 hover:text-primary-accent">
        <div className={cn('flex items-center gap-1.5 text-sm font-medium', cancelled && 'text-muted-foreground line-through')}>
          {formatLongDate(d.starts_at)} · {formatSessionTime(d.starts_at)}–{formatSessionTime(d.ends_at)}
          {d.is_makeup && <Repeat2 className="size-3.5 text-sky-600" aria-label="Telafi" />}
        </div>
        <div className="truncate text-xs text-muted-foreground">
          {cancelled
            ? `İptal${d.cancelled_by_party ? ` (${PARTY[d.cancelled_by_party]})` : ''}${d.is_late_cancel ? ' · geç iptal' : ''}`
            : d.topic || (d.status === 'completed' ? 'Yapıldı' : 'Planlı')}
        </div>
      </Link>
      {children}
    </li>
  )
}
