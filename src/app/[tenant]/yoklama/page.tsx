import { notFound } from 'next/navigation'
import { CalendarCheck, CheckCircle2, ClipboardList, Clock, MapPin } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { ButtonLink } from '@/components/ui/button-link'
import { Card, CardContent } from '@/components/ui/card'
import { hasPermission, requireTenantContext } from '@/lib/auth/tenant-context'
import { createClient } from '@/lib/supabase/server'
import { formatLongDate } from '@/lib/format'
import { formatSessionTime, istanbulDateKey } from '@/lib/schedule'
import { cn } from '@/lib/utils'

type Session = {
  id: string
  starts_at: string
  ends_at: string
  status: string
  attendance_taken_at: string | null
  class_groups: { name: string } | null
  classrooms: { name: string } | null
}

function mapSession(s: Record<string, unknown>): Session {
  return {
    id: s.id as string,
    starts_at: s.starts_at as string,
    ends_at: s.ends_at as string,
    status: s.status as string,
    attendance_taken_at: (s.attendance_taken_at as string | null) ?? null,
    class_groups: s.class_groups as Session['class_groups'],
    classrooms: s.classrooms as Session['classrooms'],
  }
}

export default async function YoklamaPage({ params }: PageProps<'/[tenant]/yoklama'>) {
  const { tenant: slug } = await params
  const context = await requireTenantContext(slug)

  if (!hasPermission(context, 'scheduling.attendance.read')) {
    notFound()
  }

  const canRecord = hasPermission(context, 'scheduling.attendance.record')
  const supabase = await createClient()
  const now = new Date()
  const nowIso = now.toISOString()

  const todayKey = istanbulDateKey(now)
  // Bugünün İstanbul sınırlarını UTC olarak yaklaşık hesapla (geniş al, sonra filtrele)
  const dayStart = new Date(now.getTime() - 27 * 60 * 60 * 1000).toISOString()
  const dayEnd = new Date(now.getTime() + 27 * 60 * 60 * 1000).toISOString()

  const select =
    'id, starts_at, ends_at, status, attendance_taken_at, class_groups(name), classrooms(name)'

  const [pendingRes, todayRes] = await Promise.all([
    // Bekleyen: bitmiş, yoklaması alınmamış
    supabase
      .from('sessions')
      .select(select)
      .eq('tenant_id', context.tenant.id)
      .eq('status', 'scheduled')
      .is('attendance_taken_at', null)
      .lt('ends_at', nowIso)
      .order('starts_at', { ascending: false })
      .limit(50),
    // Bugün civarı (İstanbul gününe göre filtrelenecek)
    supabase
      .from('sessions')
      .select(select)
      .eq('tenant_id', context.tenant.id)
      .neq('status', 'cancelled')
      .gte('starts_at', dayStart)
      .lte('starts_at', dayEnd)
      .order('starts_at'),
  ])

  const pending = (pendingRes.data ?? []).map(mapSession)
  const today = (todayRes.data ?? [])
    .map(mapSession)
    .filter((s) => istanbulDateKey(s.starts_at) === todayKey)

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Yoklama</h1>
        <p className="text-sm text-muted-foreground">
          Bekleyen yoklamalar ve bugünkü dersler
        </p>
      </div>

      {/* Bekleyen yoklamalar */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <ClipboardList className="size-4 text-muted-foreground" />
          <h2 className="text-sm font-medium">Bekleyen yoklamalar</h2>
          {pending.length > 0 && (
            <Badge variant="outline" className="border-amber-200 bg-amber-100 text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              {pending.length}
            </Badge>
          )}
        </div>
        {pending.length === 0 ? (
          <div className="flex items-center gap-2 rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
            <CheckCircle2 className="size-4 text-emerald-600" />
            Bekleyen yoklama yok. Her şey güncel.
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {pending.map((s) => (
              <SessionRow key={s.id} slug={slug} session={s} canRecord={canRecord} />
            ))}
          </div>
        )}
      </section>

      {/* Bugünkü dersler */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <CalendarCheck className="size-4 text-muted-foreground" />
          <h2 className="text-sm font-medium">Bugünkü dersler</h2>
        </div>
        {today.length === 0 ? (
          <div className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
            Bugün ders yok.
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {today.map((s) => (
              <SessionRow key={s.id} slug={slug} session={s} canRecord={canRecord} />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

function SessionRow({
  slug,
  session,
  canRecord,
}: {
  slug: string
  session: Session
  canRecord: boolean
}) {
  const taken = Boolean(session.attendance_taken_at)
  return (
    <Card>
      <CardContent className="flex flex-wrap items-center gap-3 p-3">
        <div className="min-w-0 flex-1">
          <div className="font-medium">{session.class_groups?.name ?? 'Ders'}</div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
            <span>{formatLongDate(session.starts_at)}</span>
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3" />
              {formatSessionTime(session.starts_at)}
            </span>
            {session.classrooms?.name && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3" />
                {session.classrooms.name}
              </span>
            )}
          </div>
        </div>
        {taken ? (
          <Badge variant="outline" className="gap-1 border-emerald-200 bg-emerald-100 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
            <CheckCircle2 className="size-3" />
            Alındı
          </Badge>
        ) : null}
        {canRecord && (
          <ButtonLink
            href={`/${slug}/yoklama/${session.id}`}
            size="sm"
            variant={taken ? 'outline' : 'default'}
            className={cn(!taken && 'shrink-0')}
          >
            {taken ? 'Görüntüle' : 'Yoklama al'}
          </ButtonLink>
        )}
      </CardContent>
    </Card>
  )
}
