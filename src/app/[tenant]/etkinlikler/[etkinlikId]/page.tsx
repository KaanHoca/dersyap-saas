import { notFound } from 'next/navigation'
import { ArrowLeft, CalendarDays, Info, MapPin } from 'lucide-react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { ButtonLink } from '@/components/ui/button-link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  hasPermission, isModuleEnabled, requireTenantContext, term,
} from '@/lib/auth/tenant-context'
import { hasFeature } from '@/lib/modules/features'
import { createClient } from '@/lib/supabase/server'
import { formatDateTime } from '@/lib/format'
import { istanbulDateKey, istanbulTimeKey } from '@/lib/schedule'
import { cn } from '@/lib/utils'
import { DURUM_ETIKETLERI, DURUM_RENKLERI, TUR_ETIKETLERI } from '../etiketler'
import { EtkinlikDialog } from '../etkinlik-dialog'
import { EtkinlikSil } from '../etkinlik-sil'
import { DurumDegistir, YazdirButonu } from './durum-degistir'
import { KatilimciDialog, SahneSatirAksiyon } from './sahne-aksiyonlar'

type Performer = {
  id: string
  student_id: string
  piece_id: string | null
  piece_title: string | null
  accompanist: string | null
  notes: string | null
  sort_order: number
  students: { full_name: string | null } | null
  repertoire_pieces: { title: string } | null
}

export default async function EtkinlikDetayPage({ params }: PageProps<'/[tenant]/etkinlikler/[etkinlikId]'>) {
  const { tenant: slug, etkinlikId } = await params
  const context = await requireTenantContext(slug)
  if (!hasPermission(context, 'events.event.read')) notFound()

  const canManage = hasPermission(context, 'events.event.manage')
  const showPerformers = hasFeature(context, 'events.performers')
  const catalogOpen = isModuleEnabled(context, 'music_progress')
  const classroomLabel = term(context, 'classroom', 'Derslik')

  const supabase = await createClient()
  const { data: etkinlik } = await supabase.from('events')
    .select('id, title, event_type, starts_at, ends_at, location, classroom_id, description, status')
    .eq('id', etkinlikId).eq('tenant_id', context.tenant.id).is('deleted_at', null).single()
  if (!etkinlik) notFound()

  const [odaRes, performersRes, studentsRes, piecesRes] = await Promise.all([
    supabase.from('classrooms').select('id, name')
      .eq('tenant_id', context.tenant.id).eq('is_active', true).order('name'),
    showPerformers
      ? supabase.from('event_performers')
          .select('id, student_id, piece_id, piece_title, accompanist, notes, sort_order, students(full_name), repertoire_pieces(title)')
          .eq('event_id', etkinlikId).eq('tenant_id', context.tenant.id)
          .order('sort_order').order('created_at')
      : Promise.resolve({ data: [] }),
    showPerformers && canManage
      ? supabase.from('students').select('id, full_name')
          .eq('tenant_id', context.tenant.id).is('deleted_at', null).order('full_name')
      : Promise.resolve({ data: [] }),
    showPerformers && canManage && catalogOpen
      ? supabase.from('repertoire_pieces').select('id, title')
          .eq('tenant_id', context.tenant.id).eq('is_active', true).order('title')
      : Promise.resolve({ data: [] }),
  ])

  const classrooms = odaRes.data ?? []
  const odaAdi = classrooms.find((c) => c.id === etkinlik.classroom_id)?.name ?? null
  const performers = (performersRes.data ?? []) as unknown as Performer[]
  const students = (studentsRes.data ?? []).map((s) => ({ id: s.id, full_name: s.full_name ?? '—' }))
  const pieces = catalogOpen ? (piecesRes.data ?? []) : null
  const yer = [etkinlik.location, odaAdi].filter(Boolean).join(' · ')

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <ButtonLink href={`/${slug}/etkinlikler`} variant="ghost" size="icon-sm" aria-label="Geri" className="print:hidden">
            <ArrowLeft className="size-4" />
          </ButtonLink>
          <div>
            <h1 className="text-2xl font-semibold">{etkinlik.title}</h1>
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <Badge variant="outline" className="text-[0.65rem] text-muted-foreground">
                {TUR_ETIKETLERI[etkinlik.event_type] ?? etkinlik.event_type}
              </Badge>
              <Badge variant="outline" className={cn('text-[0.65rem] print:hidden', DURUM_RENKLERI[etkinlik.status])}>
                {DURUM_ETIKETLERI[etkinlik.status] ?? etkinlik.status}
              </Badge>
            </div>
          </div>
        </div>
        {canManage && (
          <div className="flex items-center gap-1 print:hidden">
            <EtkinlikDialog
              tenantSlug={slug}
              classrooms={classrooms}
              classroomLabel={classroomLabel}
              trigger="icon"
              etkinlik={{
                id: etkinlik.id,
                title: etkinlik.title,
                event_type: etkinlik.event_type,
                date: istanbulDateKey(etkinlik.starts_at),
                startTime: istanbulTimeKey(etkinlik.starts_at),
                endTime: etkinlik.ends_at ? istanbulTimeKey(etkinlik.ends_at) : '',
                location: etkinlik.location,
                classroom_id: etkinlik.classroom_id,
                description: etkinlik.description,
              }}
            />
            <EtkinlikSil tenantSlug={slug} etkinlikId={etkinlik.id} geriDon />
          </div>
        )}
      </div>

      <Card>
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-col gap-1 text-sm">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="size-4 text-muted-foreground" />
              {formatDateTime(etkinlik.starts_at)}
              {etkinlik.ends_at && ` – ${istanbulTimeKey(etkinlik.ends_at)}`}
            </span>
            {yer && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="size-4 text-muted-foreground" />{yer}
              </span>
            )}
          </div>
          {etkinlik.description && (
            <p className="whitespace-pre-line text-sm text-muted-foreground">{etkinlik.description}</p>
          )}
          {canManage && (
            <div className="flex flex-col gap-1.5 border-t pt-3 print:hidden">
              <span className="text-xs font-medium text-muted-foreground">Durum</span>
              <DurumDegistir tenantSlug={slug} etkinlikId={etkinlik.id} durum={etkinlik.status} />
              {catalogOpen && showPerformers && (
                <Alert className="mt-2">
                  <Info />
                  <AlertDescription>
                    Etkinlik &quot;Tamamlandı&quot; yapılınca katalogdan seçilen eserler, öğrencilerin
                    repertuvarına &quot;sahnede çalındı&quot; olarak işlenir.
                  </AlertDescription>
                </Alert>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {showPerformers && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle className="text-base">Sahne programı</CardTitle>
            <div className="flex items-center gap-2 print:hidden">
              {performers.length > 0 && <YazdirButonu />}
              {canManage && (
                <KatilimciDialog tenantSlug={slug} etkinlikId={etkinlik.id} students={students} pieces={pieces} />
              )}
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {performers.length === 0 ? (
              <p className="py-12 text-center text-sm text-muted-foreground">Sahne programı henüz boş.</p>
            ) : (
              <ol className="divide-y">
                {performers.map((p, i) => {
                  const eser = p.repertoire_pieces?.title ?? p.piece_title
                  return (
                    <li key={p.id} className="flex items-center gap-3 px-4 py-3">
                      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium tabular-nums">
                        {i + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium">{p.students?.full_name ?? '—'}</div>
                        <div className="text-xs text-muted-foreground">
                          {eser || 'Eser belirtilmedi'}
                          {p.accompanist && ` · Eşlikçi: ${p.accompanist}`}
                        </div>
                        {p.notes && <div className="text-xs text-muted-foreground">{p.notes}</div>}
                      </div>
                      {canManage && (
                        <div className="flex items-center gap-0.5 print:hidden">
                          <KatilimciDialog
                            tenantSlug={slug}
                            etkinlikId={etkinlik.id}
                            students={students}
                            pieces={pieces}
                            trigger="icon"
                            katilimci={{
                              id: p.id,
                              student_id: p.student_id,
                              piece_id: p.piece_id,
                              piece_title: p.piece_title,
                              accompanist: p.accompanist,
                              notes: p.notes,
                            }}
                          />
                          <SahneSatirAksiyon
                            tenantSlug={slug}
                            etkinlikId={etkinlik.id}
                            katilimciId={p.id}
                            ilk={i === 0}
                            son={i === performers.length - 1}
                          />
                        </div>
                      )}
                    </li>
                  )
                })}
              </ol>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
