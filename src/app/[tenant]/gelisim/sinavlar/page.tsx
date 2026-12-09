import { notFound } from 'next/navigation'
import { CalendarDays, Medal, Users } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { ButtonLink } from '@/components/ui/button-link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { hasPermission, requireFeature, requireTenantContext, term } from '@/lib/auth/tenant-context'
import { createClient } from '@/lib/supabase/server'
import { formatDate } from '@/lib/format'
import { istanbulDateKey } from '@/lib/schedule'
import { KURUM_ETIKETLERI } from '../ortak'
import { SinavDialog, type Sinav } from './sinav-dialog'
import { SinavSil } from './sinav-aksiyonlar'

export default async function SinavlarPage({ params }: PageProps<'/[tenant]/gelisim/sinavlar'>) {
  const { tenant: slug } = await params
  const context = await requireTenantContext(slug)
  if (!hasPermission(context, 'music_progress.record.read')) notFound()
  requireFeature(context, 'music_progress.exams')

  const canManage = hasPermission(context, 'music_progress.record.manage')
  const subjectLabel = term(context, 'subject', 'Branş')

  const supabase = await createClient()
  const [examsRes, subjectsRes, levelsRes, candRes] = await Promise.all([
    supabase.from('music_exams')
      .select('id, name, exam_board, subject_id, level_id, exam_date, location, sections, max_score, notes')
      .eq('tenant_id', context.tenant.id).is('deleted_at', null).order('exam_date', { ascending: false }),
    supabase.from('subjects').select('id, name').eq('tenant_id', context.tenant.id).eq('is_active', true).order('name'),
    supabase.from('music_levels').select('id, scale_name, name').eq('tenant_id', context.tenant.id)
      .order('scale_name').order('sort_order'),
    supabase.from('music_exam_candidates').select('exam_id, result').eq('tenant_id', context.tenant.id),
  ])

  const exams: Sinav[] = (examsRes.data ?? []).map((e) => ({
    id: e.id, name: e.name, exam_board: e.exam_board, subject_id: e.subject_id, level_id: e.level_id,
    exam_date: e.exam_date, location: e.location, max_score: Number(e.max_score), notes: e.notes,
    sections: Array.isArray(e.sections) ? e.sections.filter((x): x is string => typeof x === 'string') : [],
  }))
  const subjects = (subjectsRes.data ?? []).map((s) => ({ id: s.id, name: s.name }))
  const levels = (levelsRes.data ?? []).map((l) => ({ id: l.id, name: `${l.scale_name} · ${l.name}` }))
  const subjectName = new Map(subjects.map((s) => [s.id, s.name]))
  const levelName = new Map(levels.map((l) => [l.id, l.name]))

  const total = new Map<string, number>()
  const passed = new Map<string, number>()
  for (const c of candRes.data ?? []) {
    total.set(c.exam_id, (total.get(c.exam_id) ?? 0) + 1)
    if (c.result === 'pass' || c.result === 'merit' || c.result === 'distinction') {
      passed.set(c.exam_id, (passed.get(c.exam_id) ?? 0) + 1)
    }
  }
  const today = istanbulDateKey(new Date())

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Müzik Sınavları</h1>
          <p className="text-sm text-muted-foreground">
            {exams.length > 0 ? `${exams.length} sınav` : 'Henüz sınav yok'}
          </p>
        </div>
        {canManage && <SinavDialog tenantSlug={slug} today={today} subjects={subjects} levels={levels} subjectLabel={subjectLabel} />}
      </div>

      {exams.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-muted/20 py-16 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground ring-1 ring-border shadow-sm">
            <Medal className="size-6 text-muted-foreground" />
          </span>
          <p className="font-medium">Henüz sınav yok</p>
          <p className="max-w-md text-sm text-muted-foreground">
            Kur geçiş ya da ABRSM gibi bir sınav oluşturun; adayları ve sonuçları girin, geçenlerin seviyesi otomatik işlensin.
          </p>
          {canManage && <SinavDialog tenantSlug={slug} today={today} subjects={subjects} levels={levels} subjectLabel={subjectLabel} />}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {exams.map((e) => (
            <Card key={e.id}>
              <CardHeader>
                <CardTitle className="flex items-start justify-between gap-2 text-base">
                  <span className="min-w-0">{e.name}</span>
                  <Badge variant="outline" className="shrink-0 border-primary/20 bg-primary/15 text-primary-accent">
                    {KURUM_ETIKETLERI[e.exam_board] ?? e.exam_board}
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <div className="flex flex-col gap-1 text-sm text-muted-foreground">
                  <span className="flex items-center gap-1.5"><CalendarDays className="size-4" />{formatDate(e.exam_date)}{e.location && ` · ${e.location}`}</span>
                  <span>{e.subject_id ? subjectName.get(e.subject_id) ?? '—' : subjectLabel + ': —'}
                    {e.level_id && ` · Hedef: ${levelName.get(e.level_id) ?? '—'}`}</span>
                  <span className="flex items-center gap-1.5">
                    <Users className="size-4" />{total.get(e.id) ?? 0} aday · {passed.get(e.id) ?? 0} geçen
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <ButtonLink href={`/${slug}/gelisim/sinavlar/${e.id}`} variant="outline" size="sm">Adaylar ve sonuçlar</ButtonLink>
                  {canManage && (
                    <div className="flex items-center gap-1">
                      <SinavDialog tenantSlug={slug} sinav={e} today={today} subjects={subjects} levels={levels} subjectLabel={subjectLabel} trigger="icon" />
                      <SinavSil tenantSlug={slug} sinavId={e.id} />
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
