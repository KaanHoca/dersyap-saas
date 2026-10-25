import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CalendarDays, ChevronLeft, ChevronRight, Clock, MapPin } from 'lucide-react'

import { ButtonLink } from '@/components/ui/button-link'
import { hasPermission, requireTenantContext, term } from '@/lib/auth/tenant-context'
import { createClient } from '@/lib/supabase/server'
import {
  buildWeek,
  dayHeaderLabel,
  formatSessionTime,
  istanbulDateKey,
  weekdayLabel,
  weekRangeLabel,
} from '@/lib/schedule'
import { hasFeature } from '@/lib/modules/features'
import { cn } from '@/lib/utils'

type Session = {
  id: string
  starts_at: string
  ends_at: string
  status: string
  topic: string | null
  class_groups: { name: string; courses: { subjects: { color: string | null } | null } | null } | null
  classrooms: { name: string } | null
}

export default async function TakvimPage({ params, searchParams }: PageProps<'/[tenant]/takvim'>) {
  const { tenant: slug } = await params
  const sp = await searchParams
  const context = await requireTenantContext(slug)

  if (!hasPermission(context, 'scheduling.session.read')) {
    notFound()
  }

  const week = buildWeek(typeof sp.hafta === 'string' ? sp.hafta : undefined, new Date())

  const supabase = await createClient()
  const { data } = await supabase
    .from('sessions')
    .select(
      'id, starts_at, ends_at, status, topic, class_groups(name, courses(subjects(color))), classrooms(name)',
    )
    .eq('tenant_id', context.tenant.id)
    .gte('starts_at', week.startUtc.toISOString())
    .lt('starts_at', week.endUtc.toISOString())
    .neq('status', 'cancelled')
    .order('starts_at')

  const sessions = (data ?? []).map((s) => ({
    ...s,
    class_groups: s.class_groups as unknown as Session['class_groups'],
    classrooms: s.classrooms as unknown as { name: string } | null,
  })) as Session[]

  // Günlere göre grupla (İstanbul gününe göre)
  const byDay = new Map<string, Session[]>()
  for (const s of sessions) {
    const key = istanbulDateKey(s.starts_at)
    const arr = byDay.get(key) ?? []
    arr.push(s)
    byDay.set(key, arr)
  }

  const sessionTerm = term(context, 'session', 'Ders')

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Ders Programı</h1>
          <p className="text-sm text-muted-foreground">{weekRangeLabel(week)}</p>
        </div>
        <div className="flex items-center gap-2">
          <ButtonLink href={`/${slug}/takvim?hafta=${week.prevKey}`} variant="outline" size="icon-sm" aria-label="Önceki hafta">
            <ChevronLeft className="size-4" />
          </ButtonLink>
          <ButtonLink href={`/${slug}/takvim`} variant="outline" size="sm">
            Bugün
          </ButtonLink>
          <ButtonLink href={`/${slug}/takvim?hafta=${week.nextKey}`} variant="outline" size="icon-sm" aria-label="Sonraki hafta">
            <ChevronRight className="size-4" />
          </ButtonLink>
        </div>
      </div>

      {sessions.length === 0 && (
        <div className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">
          Bu hafta {sessionTerm.toLocaleLowerCase('tr-TR')} yok. Grupların ders programından
          dersleri üretebilirsiniz.
        </div>
      )}

      {/* 7 sütunlu hafta ızgarası (mobilde dikey) */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-7">
        {week.days.map((day) => {
          const daySessions = byDay.get(day.key) ?? []
          return (
            <div
              key={day.key}
              className={cn(
                'flex flex-col gap-2 rounded-lg border p-2',
                day.isToday && 'border-primary/40 bg-primary/[0.04]',
              )}
            >
              <div className="flex items-baseline justify-between px-1">
                <span className={cn('text-sm font-medium', day.isToday && 'text-primary-accent')}>
                  {weekdayLabel(day.iso)}
                </span>
                <span className="text-xs text-muted-foreground">{dayHeaderLabel(day.date)}</span>
              </div>

              {daySessions.length === 0 ? (
                <div className="flex-1 rounded-md py-4 text-center text-xs text-muted-foreground/60">
                  —
                </div>
              ) : (
                <div className="flex flex-col gap-1.5">
                  {daySessions.map((s) => {
                    const color = s.class_groups?.courses?.subjects?.color ?? 'var(--primary)'
                    const done = s.status === 'completed'
                    return (
                      <div
                        key={s.id}
                        className={cn(
                          'rounded-md border-l-2 bg-muted/40 px-2 py-1.5 text-xs',
                          done && 'opacity-60',
                        )}
                        style={{ borderLeftColor: color }}
                      >
                        <div className="flex items-center gap-1 font-medium">
                          <Clock className="size-3 text-muted-foreground" />
                          {formatSessionTime(s.starts_at)}
                        </div>
                        <div className="mt-0.5 truncate font-medium">
                          {s.class_groups?.name ?? '—'}
                        </div>
                        {s.classrooms?.name && (
                          <div className="mt-0.5 flex items-center gap-1 text-muted-foreground">
                            <MapPin className="size-3" />
                            {s.classrooms.name}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </div>

      {hasFeature(context, 'scheduling.attendance') && (
        <p className="text-xs text-muted-foreground">
          <CalendarDays className="mr-1 inline size-3.5" />
          Yoklama almak için{' '}
          <Link href={`/${slug}/yoklama`} className="font-medium text-primary-accent underline underline-offset-4">
            Yoklama
          </Link>{' '}
          ekranını kullanın.
        </p>
      )}
    </div>
  )
}
