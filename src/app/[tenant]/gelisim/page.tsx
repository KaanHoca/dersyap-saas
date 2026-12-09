import { notFound } from 'next/navigation'
import { Layers, Music } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { hasPermission, requireFeature, requireTenantContext, term } from '@/lib/auth/tenant-context'
import { createClient } from '@/lib/supabase/server'
import { formatDate } from '@/lib/format'
import { istanbulDateKey } from '@/lib/schedule'
import { cn } from '@/lib/utils'
import { SeviyeDialog } from './seviye-dialog'
import { SeviyeKayitDialog } from './seviye-kayit-dialog'
import { SeviyeDurum, SeviyeKaydiSil } from './seviye-aksiyonlar'

type Level = {
  id: string
  scale_name: string
  subject_id: string | null
  name: string
  sort_order: number
  is_active: boolean
}

export default async function SeviyelerPage({ params }: PageProps<'/[tenant]/gelisim'>) {
  const { tenant: slug } = await params
  const context = await requireTenantContext(slug)
  if (!hasPermission(context, 'music_progress.record.read')) notFound()
  requireFeature(context, 'music_progress.levels')

  const canCatalog = hasPermission(context, 'music_progress.catalog.manage')
  const canRecord = hasPermission(context, 'music_progress.record.manage')
  const subjectLabel = term(context, 'subject', 'Branş')

  const supabase = await createClient()
  const [levelsRes, subjectsRes, studentsRes, staffRes, currentRes, historyRes] = await Promise.all([
    supabase.from('music_levels').select('id, scale_name, subject_id, name, sort_order, is_active')
      .eq('tenant_id', context.tenant.id).order('scale_name').order('sort_order').order('name'),
    supabase.from('subjects').select('id, name').eq('tenant_id', context.tenant.id).eq('is_active', true).order('name'),
    supabase.from('students').select('id, full_name').eq('tenant_id', context.tenant.id).is('deleted_at', null).order('full_name'),
    supabase.from('staff').select('id, full_name').eq('tenant_id', context.tenant.id).is('deleted_at', null).order('full_name'),
    supabase.rpc('student_current_levels', { p_tenant_id: context.tenant.id }),
    supabase.from('student_levels')
      .select('id, student_id, subject_id, level_id, achieved_on, assessed_by, note, exam_candidate_id')
      .eq('tenant_id', context.tenant.id)
      .order('achieved_on', { ascending: false }).order('created_at', { ascending: false }).limit(20),
  ])

  const levels = (levelsRes.data ?? []) as Level[]
  const subjects = (subjectsRes.data ?? []).map((s) => ({ id: s.id, name: s.name }))
  const students = (studentsRes.data ?? []).map((s) => ({ id: s.id, name: s.full_name ?? '—' }))
  const staff = (staffRes.data ?? []).map((s) => ({ id: s.id, name: s.full_name ?? '—' }))
  const current = currentRes.data ?? []
  const history = historyRes.data ?? []

  const subjectName = new Map(subjects.map((s) => [s.id, s.name]))
  const studentName = new Map(students.map((s) => [s.id, s.name]))
  const staffName = new Map(staff.map((s) => [s.id, s.name]))
  const levelById = new Map(levels.map((l) => [l.id, l]))

  // Ölçeğe göre gruplama (sıralı)
  const scales = new Map<string, Level[]>()
  for (const l of levels) {
    const arr = scales.get(l.scale_name) ?? []
    arr.push(l)
    scales.set(l.scale_name, arr)
  }

  const activeLevelOptions = levels.filter((l) => l.is_active)
    .map((l) => ({ id: l.id, name: `${l.scale_name} · ${l.name}` }))
  const today = istanbulDateKey(new Date())

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Seviyeler</h1>
          <p className="text-sm text-muted-foreground">
            {levels.length > 0 ? `${levels.length} seviye · ${scales.size} ölçek` : 'Henüz seviye tanımlı değil'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canCatalog && <SeviyeDialog tenantSlug={slug} subjects={subjects} subjectLabel={subjectLabel} />}
          {canRecord && activeLevelOptions.length > 0 && (
            <SeviyeKayitDialog
              tenantSlug={slug} today={today} students={students} subjects={subjects}
              levels={activeLevelOptions} staff={staff} subjectLabel={subjectLabel}
            />
          )}
        </div>
      </div>

      {/* Seviye kataloğu */}
      {levels.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-muted/20 py-16 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground ring-1 ring-border shadow-sm">
            <Layers className="size-6 text-muted-foreground" />
          </span>
          <p className="font-medium">Henüz seviye tanımlı değil</p>
          <p className="max-w-md text-sm text-muted-foreground">
            Kurum içi ya da ABRSM gibi bir ölçek oluşturup seviyelerini ekleyin; öğrencilerin ilerlemesini bu seviyelerle takip edin.
          </p>
          {canCatalog && <SeviyeDialog tenantSlug={slug} subjects={subjects} subjectLabel={subjectLabel} />}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {[...scales.entries()].map(([scale, items]) => (
            <Card key={scale}>
              <CardHeader><CardTitle className="text-base">{scale}</CardTitle></CardHeader>
              <CardContent className="flex flex-col divide-y">
                {items.map((l) => (
                  <div key={l.id} className="flex items-center gap-2 py-2 first:pt-0 last:pb-0">
                    <span className="w-6 text-center text-xs tabular-nums text-muted-foreground">{l.sort_order}</span>
                    <div className={cn('min-w-0 flex-1', !l.is_active && 'opacity-60')}>
                      <div className="text-sm font-medium">{l.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {l.subject_id ? subjectName.get(l.subject_id) ?? '—' : `Tüm ${subjectLabel.toLocaleLowerCase('tr-TR')} alanları`}
                      </div>
                    </div>
                    {!l.is_active && <Badge variant="outline" className="text-[0.6rem]">Pasif</Badge>}
                    {canCatalog && (
                      <>
                        <SeviyeDialog tenantSlug={slug} seviye={l} subjects={subjects} subjectLabel={subjectLabel} trigger="icon" />
                        <SeviyeDurum tenantSlug={slug} seviyeId={l.id} aktif={l.is_active} />
                      </>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Güncel seviyeler */}
      <div className="flex flex-col gap-3">
        <h2 className="text-sm font-medium text-muted-foreground">Öğrencilerin güncel seviyeleri</h2>
        {current.length === 0 ? (
          <p className="rounded-lg border border-dashed py-8 text-center text-sm text-muted-foreground">
            Henüz seviye kaydı yok.
          </p>
        ) : (
          <div className="overflow-hidden rounded-lg border shadow-xs">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40">
                  <TableHead>Öğrenci</TableHead>
                  <TableHead>{subjectLabel}</TableHead>
                  <TableHead>Seviye</TableHead>
                  <TableHead className="hidden sm:table-cell">Ölçek</TableHead>
                  <TableHead className="text-right">Tarih</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {current.map((c) => (
                  <TableRow key={`${c.student_id}-${c.subject_id ?? 'x'}`}>
                    <TableCell className="font-medium">{studentName.get(c.student_id) ?? '—'}</TableCell>
                    <TableCell>{c.subject_name ?? '—'}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="border-primary/20 bg-primary/15 text-primary-accent">{c.level_name}</Badge>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell text-muted-foreground">{c.scale_name}</TableCell>
                    <TableCell className="text-right text-muted-foreground tabular-nums">{formatDate(c.achieved_on)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      {/* Geçmiş */}
      {history.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-base flex items-center gap-2"><Music className="size-4 text-muted-foreground" />Son seviye kayıtları</CardTitle></CardHeader>
          <CardContent className="flex flex-col divide-y">
            {history.map((h) => {
              const lvl = levelById.get(h.level_id)
              const fromExam = h.exam_candidate_id !== null
              return (
                <div key={h.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium">
                      {studentName.get(h.student_id) ?? '—'} · {lvl ? `${lvl.scale_name} · ${lvl.name}` : '—'}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {formatDate(h.achieved_on)}
                      {h.subject_id && ` · ${subjectName.get(h.subject_id) ?? '—'}`}
                      {h.assessed_by && ` · ${staffName.get(h.assessed_by) ?? '—'}`}
                      {h.note && ` · ${h.note}`}
                    </div>
                  </div>
                  {fromExam && (
                    <Badge variant="outline" className="text-[0.6rem] border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">Sınavdan</Badge>
                  )}
                  {canRecord && !fromExam && <SeviyeKaydiSil tenantSlug={slug} kayitId={h.id} />}
                </div>
              )
            })}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
