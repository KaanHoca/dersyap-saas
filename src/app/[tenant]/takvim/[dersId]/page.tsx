import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, CalendarDays, ClipboardCheck, Clock, MapPin, Repeat2, UserRound, Users } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { ButtonLink } from '@/components/ui/button-link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { hasPermission, isModuleEnabled, requireModuleContext, term } from '@/lib/auth/tenant-context'
import { ATTENDANCE_STATUS, type AttendanceStatus } from '@/lib/attendance'
import { formatDateTime, formatLongDate } from '@/lib/format'
import { hasFeature } from '@/lib/modules/features'
import { formatSessionTime, istanbulDateKey, minutesBetween } from '@/lib/schedule'
import { createClient } from '@/lib/supabase/server'
import { cn } from '@/lib/utils'
import { DersIslemMenusu } from '../_ders/ders-islemleri'
import { DersNotu } from '../_ders/ders-notu'
import { dersSecenekleri } from '../_ders/secenekler'

const STATUS: Record<string, { label: string; className: string }> = {
  scheduled: { label: 'Planlı', className: 'border-sky-500/20 bg-sky-500/10 text-sky-700 dark:text-sky-300' },
  completed: { label: 'Yapıldı', className: 'border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' },
  cancelled: { label: 'İptal', className: 'border-rose-500/20 bg-rose-500/10 text-rose-700 dark:text-rose-300' },
  postponed: { label: 'Ertelendi', className: 'border-amber-500/20 bg-amber-500/10 text-amber-700 dark:text-amber-300' },
}
const PARTY: Record<string, string> = { student: 'öğrenci', teacher: 'öğretmen', institution: 'kurum' }
const USAGE: Record<string, string> = {
  attended: 'Derse geldi', no_show: 'Gelmedi', late_cancel: 'Geç iptal', manual: 'Elle düzeltme',
}

type Ders = {
  id: string
  starts_at: string
  ends_at: string
  status: string
  topic: string | null
  notes: string | null
  is_makeup: boolean
  makeup_of_session_id: string | null
  cancelled_at: string | null
  cancel_reason: string | null
  cancelled_by_party: string | null
  is_late_cancel: boolean
  attendance_taken_at: string | null
  teacher_id: string | null
  classroom_id: string | null
  class_group_id: string
  class_groups: {
    id: string
    name: string
    group_type: string
    courses: { name: string; subjects: { name: string; color: string | null } | null } | null
  } | null
  staff: { full_name: string | null } | null
  classrooms: { name: string } | null
}

export default async function DersDetayPage({ params }: PageProps<'/[tenant]/takvim/[dersId]'>) {
  const { tenant: slug, dersId } = await params
  const context = await requireModuleContext(slug, 'scheduling')
  if (!hasPermission(context, 'scheduling.session.read')) notFound()

  const supabase = await createClient()
  const { data } = await supabase
    .from('sessions')
    .select(
      'id, starts_at, ends_at, status, topic, notes, is_makeup, makeup_of_session_id, cancelled_at, cancel_reason, ' +
        'cancelled_by_party, is_late_cancel, attendance_taken_at, teacher_id, classroom_id, class_group_id, ' +
        'class_groups!sessions_class_group_id_fkey(id, name, group_type, courses!class_groups_course_id_fkey(name, subjects!courses_subject_id_fkey(name, color))), ' +
        'staff!sessions_teacher_id_fkey(full_name), classrooms!sessions_classroom_id_fkey(name)',
    )
    .eq('id', dersId)
    .eq('tenant_id', context.tenant.id)
    .maybeSingle()
  const ders = data as unknown as Ders | null
  if (!ders) notFound()

  const sessionDate = istanbulDateKey(ders.starts_at)
  const packagesOn = isModuleEnabled(context, 'lesson_packages') && hasPermission(context, 'lesson_packages.package.read')

  const [enrollRes, attendanceRes, makeupRes, originalRes, usageRes, secenekler] = await Promise.all([
    supabase.from('enrollments')
      .select('student_id, enrolled_at, left_at, status, students(full_name)')
      .eq('class_group_id', ders.class_group_id)
      .in('status', ['active', 'frozen', 'left', 'completed']),
    supabase.from('attendance').select('student_id, status').eq('session_id', ders.id),
    supabase.from('sessions').select('id, starts_at, status').eq('makeup_of_session_id', ders.id)
      .neq('status', 'cancelled').maybeSingle(),
    ders.makeup_of_session_id
      ? supabase.from('sessions').select('id, starts_at').eq('id', ders.makeup_of_session_id).maybeSingle()
      : Promise.resolve({ data: null }),
    packagesOn
      ? supabase.from('package_usages').select('student_id, reason, student_packages(name)').eq('session_id', ders.id)
      : Promise.resolve({ data: [] as { student_id: string; reason: string; student_packages: unknown }[] }),
    dersSecenekleri(supabase, context),
  ])

  const attendance = new Map((attendanceRes.data ?? []).map((a) => [a.student_id, a.status as AttendanceStatus]))
  const usages = new Map(
    (usageRes.data ?? []).map((u) => [u.student_id, { reason: u.reason, name: (u.student_packages as { name: string } | null)?.name }]),
  )
  const roster = (enrollRes.data ?? [])
    .filter((e) => (!e.enrolled_at || e.enrolled_at <= sessionDate) && (!e.left_at || e.left_at >= sessionDate))
    .map((e) => ({
      id: e.student_id,
      name: (e.students as { full_name: string | null } | null)?.full_name ?? '—',
      frozen: e.status === 'frozen',
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'tr'))

  const group = ders.class_groups
  const isPrivate = group?.group_type === 'private'
  const groupHref = isPrivate ? `/${slug}/bireysel/${ders.class_group_id}` : `/${slug}/gruplar/${ders.class_group_id}`
  const canManage = hasPermission(context, 'scheduling.session.manage')
  const canRecord = hasPermission(context, 'scheduling.attendance.record')
  const meta = STATUS[ders.status] ?? STATUS.scheduled!
  const sessionTerm = term(context, 'session', 'Ders')

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <ButtonLink href={`/${slug}/takvim?hafta=${sessionDate}`} variant="ghost" size="icon-sm" aria-label="Takvime dön">
            <ArrowLeft className="size-4" />
          </ButtonLink>
          <span className="size-10 shrink-0 rounded-lg" style={{ backgroundColor: group?.courses?.subjects?.color ?? 'var(--muted)' }} aria-hidden />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold">{group?.name ?? sessionTerm}</h1>
              <Badge variant="outline" className={meta.className}>{meta.label}</Badge>
              {ders.is_makeup && <Badge variant="outline" className="gap-1"><Repeat2 className="size-3" />Telafi</Badge>}
              {isPrivate && <Badge variant="outline">Bireysel</Badge>}
            </div>
            <p className="text-sm text-muted-foreground">
              {formatLongDate(ders.starts_at)} · {formatSessionTime(ders.starts_at)}–{formatSessionTime(ders.ends_at)}
              {' '}({minutesBetween(ders.starts_at, ders.ends_at)} dk)
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {hasFeature(context, 'scheduling.attendance') && canRecord && ders.status !== 'cancelled' && (
            <ButtonLink href={`/${slug}/yoklama/${ders.id}`} variant="outline" size="sm">
              <ClipboardCheck className="size-4" />Yoklama
            </ButtonLink>
          )}
          {canManage && (
            <DersIslemMenusu
              tenantSlug={slug}
              size="sm"
              ders={{
                id: ders.id,
                starts_at: ders.starts_at,
                ends_at: ders.ends_at,
                status: ders.status,
                teacher_id: ders.teacher_id,
                classroom_id: ders.classroom_id,
                class_group_id: ders.class_group_id,
              }}
              secenekler={secenekler}
            />
          )}
        </div>
      </div>

      {ders.status === 'cancelled' && (
        <div className="rounded-lg border border-rose-500/20 bg-rose-500/5 p-3 text-sm">
          <span className="font-medium">İptal edildi</span>
          {ders.cancelled_by_party && <> · {PARTY[ders.cancelled_by_party]} iptali</>}
          {ders.is_late_cancel && <Badge variant="outline" className="ml-2 text-rose-600">Geç iptal</Badge>}
          {ders.cancelled_at && <span className="text-muted-foreground"> · {formatDateTime(ders.cancelled_at)}</span>}
          {ders.cancel_reason && <div className="mt-1 text-muted-foreground">{ders.cancel_reason}</div>}
          {makeupRes.data && (
            <div className="mt-1">
              Telafisi:{' '}
              <Link href={`/${slug}/takvim/${makeupRes.data.id}`} className="font-medium text-primary-accent underline underline-offset-4">
                {formatLongDate(makeupRes.data.starts_at)} {formatSessionTime(makeupRes.data.starts_at)}
              </Link>
            </div>
          )}
        </div>
      )}
      {ders.is_makeup && originalRes.data && (
        <div className="rounded-lg border bg-muted/30 p-3 text-sm">
          Bu ders,{' '}
          <Link href={`/${slug}/takvim/${originalRes.data.id}`} className="font-medium text-primary-accent underline underline-offset-4">
            {formatLongDate(originalRes.data.starts_at)} {formatSessionTime(originalRes.data.starts_at)}
          </Link>{' '}
          tarihli dersin telafisidir.
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="flex flex-col gap-5 lg:col-span-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <CardTitle className="text-base">Öğrenciler <span className="text-sm font-normal text-muted-foreground">{roster.length}</span></CardTitle>
              {ders.attendance_taken_at && (
                <span className="text-xs text-muted-foreground">Yoklama: {formatDateTime(ders.attendance_taken_at)}</span>
              )}
            </CardHeader>
            <CardContent>
              {roster.length === 0 ? (
                <p className="py-4 text-center text-sm text-muted-foreground">Bu derste kayıtlı öğrenci yok.</p>
              ) : (
                <ul className="flex flex-col divide-y">
                  {roster.map((r) => {
                    const a = attendance.get(r.id)
                    const u = usages.get(r.id)
                    return (
                      <li key={r.id} className="flex items-center gap-3 py-2 first:pt-0 last:pb-0">
                        <Link href={`/${slug}/ogrenciler/${r.id}`} className="min-w-0 flex-1 truncate text-sm font-medium hover:text-primary-accent">
                          {r.name}
                        </Link>
                        {r.frozen && <Badge variant="outline" className="text-xs">Dondurulmuş</Badge>}
                        {u && (
                          <span className="text-xs text-muted-foreground" title={u.name ?? undefined}>
                            Paketten düştü · {USAGE[u.reason] ?? u.reason}
                          </span>
                        )}
                        {a && <span className={cn('text-xs font-medium', ATTENDANCE_STATUS[a].className)}>{ATTENDANCE_STATUS[a].label}</span>}
                      </li>
                    )
                  })}
                </ul>
              )}
            </CardContent>
          </Card>

          {hasFeature(context, 'scheduling.lesson_notes') && (
            <Card>
              <CardHeader><CardTitle className="text-base">Ders notu</CardTitle></CardHeader>
              <CardContent>
                <DersNotu
                  tenantSlug={slug}
                  sessionId={ders.id}
                  topic={ders.topic}
                  notes={ders.notes}
                  readOnly={!canManage && !canRecord}
                />
              </CardContent>
            </Card>
          )}
        </div>

        <Card className="h-fit">
          <CardHeader><CardTitle className="text-base">Bilgiler</CardTitle></CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            <Satir icon={Users} label={isPrivate ? 'Bireysel ders' : term(context, 'class_group', 'Grup')}>
              <Link href={groupHref} className="font-medium text-primary-accent underline-offset-4 hover:underline">{group?.name ?? '—'}</Link>
            </Satir>
            {group?.courses?.subjects?.name && (
              <Satir icon={CalendarDays} label={term(context, 'subject', 'Branş')}>{group.courses.subjects.name}</Satir>
            )}
            <Satir icon={Clock} label="Saat">{formatSessionTime(ders.starts_at)}–{formatSessionTime(ders.ends_at)}</Satir>
            {ders.staff?.full_name && <Satir icon={UserRound} label="Öğretmen">{ders.staff.full_name}</Satir>}
            {ders.classrooms?.name && <Satir icon={MapPin} label={term(context, 'classroom', 'Derslik')}>{ders.classrooms.name}</Satir>}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function Satir({ icon: Icon, label, children }: { icon: typeof Users; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2.5">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <div>
        <div className="text-xs text-muted-foreground">{label}</div>
        <div>{children}</div>
      </div>
    </div>
  )
}
