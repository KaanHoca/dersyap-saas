import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CalendarDays, MapPin, Users } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { hasPermission, requireTenantContext, term } from '@/lib/auth/tenant-context'
import { hasFeature } from '@/lib/modules/features'
import { createClient } from '@/lib/supabase/server'
import { formatDateTime } from '@/lib/format'
import { istanbulDateKey, istanbulTimeKey } from '@/lib/schedule'
import { cn } from '@/lib/utils'
import { DURUM_ETIKETLERI, DURUM_RENKLERI, TUR_ETIKETLERI } from './etiketler'
import { EtkinlikDialog, type EtkinlikFormu } from './etkinlik-dialog'
import { EtkinlikSil } from './etkinlik-sil'

type Etkinlik = {
  id: string
  title: string
  event_type: string
  starts_at: string
  ends_at: string | null
  location: string | null
  classroom_id: string | null
  description: string | null
  status: string
  event_performers: { count: number }[] | null
}

export default async function EtkinliklerPage({ params }: PageProps<'/[tenant]/etkinlikler'>) {
  const { tenant: slug } = await params
  const context = await requireTenantContext(slug)
  if (!hasPermission(context, 'events.event.read')) notFound()

  const canManage = hasPermission(context, 'events.event.manage')
  const showPerformers = hasFeature(context, 'events.performers')
  const classroomLabel = term(context, 'classroom', 'Derslik')

  const supabase = await createClient()
  const simdi = new Date().toISOString()
  const cols = 'id, title, event_type, starts_at, ends_at, location, classroom_id, description, status, event_performers(count)'
  const [yaklasanRes, gecmisRes, odaRes] = await Promise.all([
    supabase.from('events').select(cols)
      .eq('tenant_id', context.tenant.id).is('deleted_at', null)
      .gte('starts_at', simdi).order('starts_at'),
    supabase.from('events').select(cols)
      .eq('tenant_id', context.tenant.id).is('deleted_at', null)
      .lt('starts_at', simdi).order('starts_at', { ascending: false }).limit(50),
    supabase.from('classrooms').select('id, name')
      .eq('tenant_id', context.tenant.id).eq('is_active', true).order('name'),
  ])

  const yaklasan = (yaklasanRes.data ?? []) as unknown as Etkinlik[]
  const gecmis = (gecmisRes.data ?? []) as unknown as Etkinlik[]
  const classrooms = odaRes.data ?? []
  const odaAdi = new Map(classrooms.map((c) => [c.id, c.name]))

  function formuna(e: Etkinlik): EtkinlikFormu {
    return {
      id: e.id,
      title: e.title,
      event_type: e.event_type,
      date: istanbulDateKey(e.starts_at),
      startTime: istanbulTimeKey(e.starts_at),
      endTime: e.ends_at ? istanbulTimeKey(e.ends_at) : '',
      location: e.location,
      classroom_id: e.classroom_id,
      description: e.description,
    }
  }

  function kart(e: Etkinlik) {
    const sayi = e.event_performers?.[0]?.count ?? 0
    const yer = [e.location, e.classroom_id ? odaAdi.get(e.classroom_id) : null].filter(Boolean).join(' · ')
    return (
      <Card key={e.id} className={cn(e.status === 'cancelled' && 'opacity-70')}>
        <CardContent className="flex flex-col gap-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 flex-col gap-1.5">
              <Badge variant="outline" className="w-fit text-[0.65rem] text-muted-foreground">
                {TUR_ETIKETLERI[e.event_type] ?? e.event_type}
              </Badge>
              <Link href={`/${slug}/etkinlikler/${e.id}`} className="font-medium hover:underline">
                {e.title}
              </Link>
            </div>
            <Badge variant="outline" className={cn('shrink-0 text-[0.65rem]', DURUM_RENKLERI[e.status])}>
              {DURUM_ETIKETLERI[e.status] ?? e.status}
            </Badge>
          </div>
          <div className="flex flex-col gap-1 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="size-3.5" />
              {formatDateTime(e.starts_at)}
              {e.ends_at && ` – ${istanbulTimeKey(e.ends_at)}`}
            </span>
            {yer && <span className="inline-flex items-center gap-1.5"><MapPin className="size-3.5" />{yer}</span>}
            {showPerformers && (
              <span className="inline-flex items-center gap-1.5">
                <Users className="size-3.5" />{sayi} katılımcı
              </span>
            )}
          </div>
          {canManage && (
            <div className="flex items-center justify-end gap-1">
              <EtkinlikDialog tenantSlug={slug} etkinlik={formuna(e)} classrooms={classrooms}
                classroomLabel={classroomLabel} trigger="icon" />
              <EtkinlikSil tenantSlug={slug} etkinlikId={e.id} />
            </div>
          )}
        </CardContent>
      </Card>
    )
  }

  const bos = yaklasan.length === 0 && gecmis.length === 0

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Etkinlikler</h1>
          <p className="text-sm text-muted-foreground">
            {bos ? 'Henüz etkinlik yok' : `${yaklasan.length} yaklaşan · ${gecmis.length} geçmiş`}
          </p>
        </div>
        {canManage && <EtkinlikDialog tenantSlug={slug} classrooms={classrooms} classroomLabel={classroomLabel} />}
      </div>

      {bos ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-muted/20 py-16 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground ring-1 ring-border shadow-sm">
            <CalendarDays className="size-6 text-muted-foreground" />
          </span>
          <p className="font-medium">Henüz etkinlik yok</p>
          <p className="max-w-md text-sm text-muted-foreground">
            Konser, resital ve atölyelerinizi planlayın; sahne programını hazırlayın.
          </p>
          {canManage && <EtkinlikDialog tenantSlug={slug} classrooms={classrooms} classroomLabel={classroomLabel} />}
        </div>
      ) : (
        <>
          <section className="flex flex-col gap-3">
            <h2 className="text-base font-semibold">Yaklaşan etkinlikler</h2>
            {yaklasan.length === 0 ? (
              <p className="rounded-lg border border-dashed py-8 text-center text-sm text-muted-foreground">
                Yaklaşan etkinlik yok.
              </p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{yaklasan.map(kart)}</div>
            )}
          </section>
          {gecmis.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="text-base font-semibold">Geçmiş etkinlikler</h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{gecmis.map(kart)}</div>
            </section>
          )}
        </>
      )}
    </div>
  )
}
