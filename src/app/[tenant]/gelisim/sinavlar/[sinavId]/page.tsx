import { notFound } from 'next/navigation'
import { ArrowLeft, Users } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { ButtonLink } from '@/components/ui/button-link'
import { hasPermission, requireFeature, requireTenantContext, term } from '@/lib/auth/tenant-context'
import { createClient } from '@/lib/supabase/server'
import { formatDate } from '@/lib/format'
import { istanbulDateKey } from '@/lib/schedule'
import { KURUM_ETIKETLERI } from '../../ortak'
import { SinavDialog } from '../sinav-dialog'
import { SinavSil } from '../sinav-aksiyonlar'
import { AdayEkle } from './aday-ekle'
import { SonucIzgarasi, type AdaySatiri } from './sonuc-izgarasi'

export default async function SinavDetayPage({ params }: PageProps<'/[tenant]/gelisim/sinavlar/[sinavId]'>) {
  const { tenant: slug, sinavId } = await params
  const context = await requireTenantContext(slug)
  if (!hasPermission(context, 'music_progress.record.read')) notFound()
  requireFeature(context, 'music_progress.exams')

  const canManage = hasPermission(context, 'music_progress.record.manage')
  const subjectLabel = term(context, 'subject', 'Branş')

  const supabase = await createClient()
  const { data: exam } = await supabase.from('music_exams')
    .select('id, name, exam_board, subject_id, level_id, exam_date, location, sections, max_score, notes')
    .eq('id', sinavId).eq('tenant_id', context.tenant.id).is('deleted_at', null).single()
  if (!exam) notFound()

  const [candRes, studentsRes, subjectsRes, levelsRes] = await Promise.all([
    supabase.from('music_exam_candidates')
      .select('id, student_id, section_scores, total_score, result, note')
      .eq('exam_id', sinavId).eq('tenant_id', context.tenant.id).order('created_at'),
    supabase.from('students').select('id, full_name').eq('tenant_id', context.tenant.id).is('deleted_at', null).order('full_name'),
    supabase.from('subjects').select('id, name').eq('tenant_id', context.tenant.id).eq('is_active', true).order('name'),
    supabase.from('music_levels').select('id, scale_name, name').eq('tenant_id', context.tenant.id)
      .order('scale_name').order('sort_order'),
  ])

  const sections = Array.isArray(exam.sections) ? exam.sections.filter((x): x is string => typeof x === 'string') : []
  const maxScore = Number(exam.max_score)
  const students = (studentsRes.data ?? []).map((s) => ({ id: s.id, name: s.full_name ?? '—' }))
  const subjects = (subjectsRes.data ?? []).map((s) => ({ id: s.id, name: s.name }))
  const levels = (levelsRes.data ?? []).map((l) => ({ id: l.id, name: `${l.scale_name} · ${l.name}` }))
  const studentName = new Map(students.map((s) => [s.id, s.name]))
  const subjectName = new Map(subjects.map((s) => [s.id, s.name]))
  const levelName = new Map(levels.map((l) => [l.id, l.name]))

  const candidates = candRes.data ?? []
  const candidateIds = new Set(candidates.map((c) => c.student_id))
  const available = students.filter((s) => !candidateIds.has(s.id))

  const rows: AdaySatiri[] = candidates.map((c) => {
    const raw = c.section_scores && typeof c.section_scores === 'object' && !Array.isArray(c.section_scores)
      ? c.section_scores : {}
    const scores: Record<string, string> = {}
    for (const s of sections) {
      const v = (raw as Record<string, unknown>)[s]
      scores[s] = typeof v === 'number' || typeof v === 'string' ? String(v) : ''
    }
    return {
      candidateId: c.id,
      fullName: studentName.get(c.student_id) ?? '—',
      scores,
      result: c.result,
      note: c.note ?? '',
      totalScore: c.total_score,
    }
  })

  const passed = candidates.filter((c) => ['pass', 'merit', 'distinction'].includes(c.result)).length
  const today = istanbulDateKey(new Date())

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <ButtonLink href={`/${slug}/gelisim/sinavlar`} variant="ghost" size="icon-sm" aria-label="Listeye dön"><ArrowLeft className="size-4" /></ButtonLink>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold">{exam.name}</h1>
              <Badge variant="outline" className="border-primary/20 bg-primary/15 text-primary-accent">
                {KURUM_ETIKETLERI[exam.exam_board] ?? exam.exam_board}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              {formatDate(exam.exam_date)}
              {exam.location && ` · ${exam.location}`}
              {exam.subject_id && ` · ${subjectName.get(exam.subject_id) ?? subjectLabel}`}
              {exam.level_id && ` · Hedef: ${levelName.get(exam.level_id) ?? '—'}`}
              {` · ${candidates.length} aday · ${passed} geçen`}
            </p>
          </div>
        </div>
        {canManage && (
          <div className="flex items-center gap-1">
            <SinavDialog
              tenantSlug={slug} today={today} subjects={subjects} levels={levels} subjectLabel={subjectLabel} trigger="icon"
              sinav={{
                id: exam.id, name: exam.name, exam_board: exam.exam_board, subject_id: exam.subject_id,
                level_id: exam.level_id, exam_date: exam.exam_date, location: exam.location,
                sections, max_score: maxScore, notes: exam.notes,
              }}
            />
            <SinavSil tenantSlug={slug} sinavId={exam.id} yonlendir />
          </div>
        )}
      </div>

      {canManage && <AdayEkle tenantSlug={slug} sinavId={sinavId} students={available} />}

      {rows.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-muted/20 py-14 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground ring-1 ring-border shadow-sm">
            <Users className="size-6 text-muted-foreground" />
          </span>
          <p className="font-medium">Henüz aday yok</p>
          <p className="max-w-md text-sm text-muted-foreground">
            Yukarıdan öğrenci seçerek aday ekleyin; ardından bölüm puanlarını ve sonucu girin.
          </p>
        </div>
      ) : (
        <SonucIzgarasi
          key={candidates.map((c) => `${c.id}:${c.result}:${c.total_score}`).join('|')}
          tenantSlug={slug} sinavId={sinavId} sections={sections} maxScore={maxScore}
          hasLevel={exam.level_id !== null} canManage={canManage} initialRows={rows}
        />
      )}
    </div>
  )
}
