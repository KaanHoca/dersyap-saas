import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CalendarDays, ChevronLeft, ChevronRight, Clock, Repeat2 } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { ButtonLink } from '@/components/ui/button-link'
import { hasPermission, requireTenantContext, term } from '@/lib/auth/tenant-context'
import { createClient } from '@/lib/supabase/server'
import {
  addDaysToKey,
  buildWeek,
  dayHeaderLabel,
  formatSessionTime,
  istanbulDateKey,
  istanbulTimeKey,
  istanbulToUtc,
  isoWeekdayOfKey,
  weekdayLabel,
  weekRangeLabel,
} from '@/lib/schedule'
import { formatLongDate } from '@/lib/format'
import { hasFeature } from '@/lib/modules/features'
import { cn } from '@/lib/utils'
import { TakvimFiltre } from './takvim-filtre'

type Session = {
  id: string
  starts_at: string
  ends_at: string
  status: string
  topic: string | null
  is_makeup: boolean
  is_late_cancel: boolean
  teacher_id: string | null
  classroom_id: string | null
  class_groups: {
    name: string
    group_type: string
    courses: { subjects: { color: string | null } | null } | null
  } | null
  classrooms: { name: string } | null
  staff: { full_name: string | null } | null
}

const SELECT =
  'id, starts_at, ends_at, status, topic, is_makeup, is_late_cancel, teacher_id, classroom_id, ' +
  'class_groups!sessions_class_group_id_fkey(name, group_type, courses!class_groups_course_id_fkey(subjects!courses_subject_id_fkey(color))), ' +
  'classrooms!sessions_classroom_id_fkey(name), staff!sessions_teacher_id_fkey(full_name)'

const str = (v: string | string[] | undefined) => (typeof v === 'string' ? v : undefined)

export default async function TakvimPage({ params, searchParams }: PageProps<'/[tenant]/takvim'>) {
  const { tenant: slug } = await params
  const sp = await searchParams
  const context = await requireTenantContext(slug)

  if (!hasPermission(context, 'scheduling.session.read')) {
    notFound()
  }

  const supabase = await createClient()
  const canManage = hasPermission(context, 'scheduling.session.manage')
  const showTeacher = hasFeature(context, 'academics.teacher_assignment')
  const showRoom = hasFeature(context, 'academics.classrooms')

  const [teachersRes, roomsRes, meRes] = await Promise.all([
    supabase.from('staff').select('id, full_name').eq('tenant_id', context.tenant.id)
      .eq('staff_type', 'teacher').is('deleted_at', null).order('full_name'),
    supabase.from('classrooms').select('id, name').eq('tenant_id', context.tenant.id)
      .eq('is_active', true).order('name'),
    supabase.from('staff').select('id').eq('tenant_id', context.tenant.id)
      .eq('membership_id', context.membership.id).maybeSingle(),
  ])
  const teachers = (teachersRes.data ?? []).map((t) => ({ id: t.id, name: t.full_name ?? '—' }))
  const rooms = roomsRes.data ?? []
  const myStaffId = meRes.data?.id ?? null

  // Öğretmen (program yönetemeyen personel) varsayılan olarak kendi derslerini görür.
  const teacherParam = str(sp.ogretmen)
  const teacherFilter =
    teacherParam === 'tum' ? null : teacherParam ?? (!canManage && myStaffId ? myStaffId : null)
  const roomFilter = str(sp.oda) ?? null
  const showCancelled = str(sp.iptal) === '1'
  const view = str(sp.gorunum) === 'gun' ? 'gun' : 'hafta'
  const axis = str(sp.eksen) === 'ogretmen' || !showRoom ? 'ogretmen' : 'oda'

  const todayKey = istanbulDateKey(new Date())
  const week = buildWeek(str(sp.hafta), new Date())
  const dayKey = /^\d{4}-\d{2}-\d{2}$/.test(str(sp.gun) ?? '') ? str(sp.gun)! : todayKey

  const rangeStart = view === 'gun' ? istanbulToUtc(dayKey, '00:00')! : week.startUtc
  const rangeEnd = view === 'gun' ? istanbulToUtc(addDaysToKey(dayKey, 1), '00:00')! : week.endUtc

  let query = supabase
    .from('sessions')
    .select(SELECT)
    .eq('tenant_id', context.tenant.id)
    .gte('starts_at', rangeStart.toISOString())
    .lt('starts_at', rangeEnd.toISOString())
    .order('starts_at')
  if (!showCancelled) query = query.neq('status', 'cancelled')
  if (teacherFilter) query = query.eq('teacher_id', teacherFilter)
  if (roomFilter) query = query.eq('classroom_id', roomFilter)

  const { data } = await query
  const sessions = (data ?? []) as unknown as Session[]

  const sessionTerm = term(context, 'session', 'Ders')
  const roomTerm = term(context, 'classroom', 'Derslik')

  // URL üretimi: mevcut filtreleri koruyarak tek parametreyi değiştirir.
  const base = new URLSearchParams()
  for (const [k, v] of Object.entries(sp)) if (typeof v === 'string') base.set(k, v)
  const href = (patch: Record<string, string | null>) => {
    const p = new URLSearchParams(base)
    for (const [k, v] of Object.entries(patch)) {
      if (v === null) p.delete(k)
      else p.set(k, v)
    }
    const qs = p.toString()
    return `/${slug}/takvim${qs ? `?${qs}` : ''}`
  }

  const prevHref = view === 'gun' ? href({ gun: addDaysToKey(dayKey, -1) }) : href({ hafta: week.prevKey })
  const nextHref = view === 'gun' ? href({ gun: addDaysToKey(dayKey, 1) }) : href({ hafta: week.nextKey })
  const todayHref = view === 'gun' ? href({ gun: null }) : href({ hafta: null })

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Ders Programı</h1>
          <p className="text-sm text-muted-foreground">
            {view === 'gun' ? `${formatLongDate(dayKey)} · ${weekdayLabel(isoWeekdayOfKey(dayKey))}` : weekRangeLabel(week)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg p-0.5 neu-inset-sm">
            <Link
              href={href({ gorunum: null })}
              className={cn('rounded-md px-2.5 py-1 text-sm', view === 'hafta' ? 'bg-muted font-medium' : 'text-muted-foreground')}
            >
              Hafta
            </Link>
            <Link
              href={href({ gorunum: 'gun', gun: view === 'gun' ? dayKey : (week.days.find((d) => d.isToday)?.key ?? week.days[0]!.key) })}
              className={cn('rounded-md px-2.5 py-1 text-sm', view === 'gun' ? 'bg-muted font-medium' : 'text-muted-foreground')}
            >
              Gün
            </Link>
          </div>
          <ButtonLink href={prevHref} variant="outline" size="icon-sm" aria-label="Önceki">
            <ChevronLeft className="size-4" />
          </ButtonLink>
          <ButtonLink href={todayHref} variant="outline" size="sm">Bugün</ButtonLink>
          <ButtonLink href={nextHref} variant="outline" size="icon-sm" aria-label="Sonraki">
            <ChevronRight className="size-4" />
          </ButtonLink>
        </div>
      </div>

      <TakvimFiltre
        teachers={showTeacher ? teachers : []}
        rooms={showRoom ? rooms : []}
        teacher={teacherParam === 'tum' ? 'tum' : (teacherFilter ?? '')}
        room={roomFilter ?? ''}
        showCancelled={showCancelled}
        view={view}
        axis={axis}
        roomTerm={roomTerm}
        canAxisRoom={showRoom}
      />

      {sessions.length === 0 && (
        <div className="rounded-lg p-4 text-center text-sm text-muted-foreground neu-inset-sm">
          Bu {view === 'gun' ? 'gün' : 'hafta'} {sessionTerm.toLocaleLowerCase('tr-TR')} yok.
        </div>
      )}

      {view === 'hafta' ? (
        <HaftaGorunumu slug={slug} sessions={sessions} week={week} showTeacher={showTeacher} />
      ) : (
        sessions.length > 0 && (
          <GunIzgarasi
            slug={slug}
            sessions={sessions}
            columns={
              axis === 'oda'
                ? [...rooms.map((r) => ({ id: r.id, name: r.name })), { id: '', name: `${roomTerm} yok` }]
                : [...teachers, { id: '', name: 'Öğretmen yok' }]
            }
            keyOf={(s) => (axis === 'oda' ? s.classroom_id : s.teacher_id) ?? ''}
            subtitle={(s) => (axis === 'oda' ? s.staff?.full_name : s.classrooms?.name) ?? null}
          />
        )
      )}

      {hasFeature(context, 'scheduling.attendance') && (
        <p className="text-xs text-muted-foreground">
          <CalendarDays className="mr-1 inline size-3.5" />
          Bir derse tıklayarak ayrıntısını açabilir; iptal, erteleme, telafi ve yoklama işlemlerini
          oradan yapabilirsiniz. Toplu yoklama için{' '}
          <Link href={`/${slug}/yoklama`} className="font-medium text-primary-accent underline underline-offset-4">
            Yoklama
          </Link>{' '}
          ekranı.
        </p>
      )}
    </div>
  )
}

function DersKarti({ slug, s, subtitle, compact }: { slug: string; s: Session; subtitle?: string | null; compact?: boolean }) {
  const color = s.class_groups?.courses?.subjects?.color ?? 'var(--primary)'
  const cancelled = s.status === 'cancelled'
  const done = s.status === 'completed'
  return (
    <Link
      href={`/${slug}/takvim/${s.id}`}
      className={cn(
        'block rounded-md border-l-2 bg-muted/40 px-2 py-1.5 text-xs transition-colors hover:bg-muted',
        done && 'opacity-60',
        cancelled && 'opacity-50',
        compact && 'h-full overflow-hidden',
      )}
      style={{ borderLeftColor: color }}
    >
      <div className="flex items-center gap-1 font-medium">
        <Clock className="size-3 text-muted-foreground" />
        {formatSessionTime(s.starts_at)}–{formatSessionTime(s.ends_at)}
        {s.is_makeup && <Repeat2 className="size-3 text-sky-600" aria-label="Telafi" />}
      </div>
      <div className={cn('mt-0.5 truncate font-medium', cancelled && 'line-through')}>
        {s.class_groups?.name ?? '—'}
      </div>
      {subtitle && <div className="mt-0.5 truncate text-muted-foreground">{subtitle}</div>}
      {cancelled && (
        <Badge variant="outline" className="mt-1 h-4 px-1 text-[0.6rem] text-rose-600">
          {s.is_late_cancel ? 'Geç iptal' : 'İptal'}
        </Badge>
      )}
    </Link>
  )
}

function HaftaGorunumu({
  slug,
  sessions,
  week,
  showTeacher,
}: {
  slug: string
  sessions: Session[]
  week: ReturnType<typeof buildWeek>
  showTeacher: boolean
}) {
  const byDay = new Map<string, Session[]>()
  for (const s of sessions) {
    const key = istanbulDateKey(s.starts_at)
    const arr = byDay.get(key) ?? []
    arr.push(s)
    byDay.set(key, arr)
  }

  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-7">
      {week.days.map((day) => {
        const daySessions = byDay.get(day.key) ?? []
        return (
          <div
            key={day.key}
            className={cn(
              'flex flex-col gap-2 rounded-lg p-2 shadow-xs',
              day.isToday && 'border-primary/40 bg-primary/[0.04]',
            )}
          >
            <Link href={`/${slug}/takvim?gorunum=gun&gun=${day.key}`} className="flex items-baseline justify-between px-1 hover:text-primary-accent">
              <span className={cn('text-sm font-medium', day.isToday && 'text-primary-accent')}>
                {weekdayLabel(day.iso)}
              </span>
              <span className="text-xs text-muted-foreground">{dayHeaderLabel(day.date)}</span>
            </Link>

            {daySessions.length === 0 ? (
              <div className="flex-1 rounded-md py-4 text-center text-xs text-muted-foreground/60">—</div>
            ) : (
              <div className="flex flex-col gap-1.5">
                {daySessions.map((s) => (
                  <DersKarti
                    key={s.id}
                    slug={slug}
                    s={s}
                    subtitle={
                      [showTeacher ? s.staff?.full_name : null, s.classrooms?.name].filter(Boolean).join(' · ') || null
                    }
                  />
                ))}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

/** Günlük ızgara: sütunlar oda ya da öğretmen, satırlar saat. */
function GunIzgarasi({
  slug,
  sessions,
  columns,
  keyOf,
  subtitle,
}: {
  slug: string
  sessions: Session[]
  columns: { id: string; name: string }[]
  keyOf: (s: Session) => string
  subtitle: (s: Session) => string | null
}) {
  const PX_PER_MIN = 1.1
  const minutesOf = (iso: string) => {
    const [h, m] = istanbulTimeKey(iso).split(':').map(Number)
    return h! * 60 + m!
  }
  const startMin = Math.max(0, Math.floor(Math.min(...sessions.map((s) => minutesOf(s.starts_at))) / 60) * 60)
  const endMin = Math.min(24 * 60, Math.ceil(Math.max(...sessions.map((s) => minutesOf(s.ends_at) || 24 * 60)) / 60) * 60)
  const height = (endMin - startMin) * PX_PER_MIN
  const hours: number[] = []
  for (let m = startMin; m < endMin; m += 60) hours.push(m)

  // Yalnız dersi olan sütunlar (+ boş olsa da tanımlı oda/öğretmenler) — boş "yok" sütunu gizlenir.
  const used = new Set(sessions.map(keyOf))
  const cols = columns.filter((c) => c.id !== '' || used.has(''))

  return (
    <div className="overflow-x-auto rounded-lg shadow-xs">
      <div className="flex min-w-max">
        <div className="sticky left-0 z-10 w-14 shrink-0 border-r bg-background">
          <div className="h-9 border-b" />
          <div className="relative" style={{ height }}>
            {hours.map((m) => (
              <div
                key={m}
                className="absolute right-1.5 -translate-y-1/2 text-[0.65rem] text-muted-foreground"
                style={{ top: (m - startMin) * PX_PER_MIN }}
              >
                {String(Math.floor(m / 60)).padStart(2, '0')}:00
              </div>
            ))}
          </div>
        </div>
        {cols.map((c) => {
          const colSessions = sessions.filter((s) => keyOf(s) === c.id)
          return (
            <div key={c.id || 'yok'} className="w-44 shrink-0 border-r last:border-r-0">
              <div className="flex h-9 items-center gap-1.5 truncate border-b bg-muted/30 px-2 text-xs font-medium">
                <span className="truncate">{c.name}</span>
                <span className="ml-auto text-muted-foreground">{colSessions.filter((s) => s.status !== 'cancelled').length || ''}</span>
              </div>
              <div className="relative" style={{ height }}>
                {hours.map((m) => (
                  <div key={m} className="absolute inset-x-0 border-t border-dashed border-border/60" style={{ top: (m - startMin) * PX_PER_MIN }} />
                ))}
                {colSessions.map((s) => {
                  const top = (minutesOf(s.starts_at) - startMin) * PX_PER_MIN
                  const h = Math.max(28, (minutesOf(s.ends_at) - minutesOf(s.starts_at)) * PX_PER_MIN)
                  return (
                    <div key={s.id} className="absolute inset-x-1" style={{ top, height: h }}>
                      <DersKarti slug={slug} s={s} subtitle={subtitle(s)} compact />
                    </div>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
