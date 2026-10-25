import { notFound } from 'next/navigation'
import { ArrowLeft, Award, Medal } from 'lucide-react'

import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { ButtonLink } from '@/components/ui/button-link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { hasPermission, requireTenantContext } from '@/lib/auth/tenant-context'
import { createClient } from '@/lib/supabase/server'
import { formatDate } from '@/lib/format'
import { computeNet } from '@/lib/exams'
import { mockExamTypeLabel } from '@/lib/mock-exams'
import { hasFeature } from '@/lib/modules/features'
import { cn } from '@/lib/utils'
import { DenemeDialog } from '../deneme-dialog'
import { denemeCezasi } from '../ceza'
import { SonucFormu } from './sonuc-formu'

function initials(name: string | null): string {
  const p = (name ?? '').trim().split(/\s+/).filter(Boolean)
  if (!p.length) return '?'
  return ((p[0]![0] ?? '') + (p.length > 1 ? p[p.length - 1]![0] : '')).toLocaleUpperCase('tr-TR')
}

export default async function DenemeDetayPage({ params }: PageProps<'/[tenant]/denemeler/[denemeId]'>) {
  const { tenant: slug, denemeId } = await params
  const context = await requireTenantContext(slug)
  if (!hasPermission(context, 'mock_exams.result.read')) notFound()

  const canManage = hasPermission(context, 'mock_exams.exam.manage')
  const canEnter = hasPermission(context, 'mock_exams.result.manage')
  const showPenalty = hasFeature(context, 'mock_exams.penalty')
  const showRanking = hasFeature(context, 'mock_exams.ranking')

  const supabase = await createClient()
  const { data: exam } = await supabase
    .from('mock_exams')
    .select('id, name, exam_type, exam_date, total_questions, wrong_penalty, description')
    .eq('id', denemeId).eq('tenant_id', context.tenant.id).is('deleted_at', null).single()
  if (!exam) notFound()

  // Ceza özelliği kapalıyken 0: net = doğru. Saklı net, kayıt anındaki cezayla
  // hesaplanmış olabilir; tutarlılık için gösterimde yeniden hesaplanır.
  const penalty = denemeCezasi(context, exam.wrong_penalty)

  const [studentsRes, resultsRes] = await Promise.all([
    supabase.from('students').select('id, full_name').eq('tenant_id', context.tenant.id).eq('status', 'active').is('deleted_at', null).order('full_name'),
    supabase.from('mock_exam_results').select('student_id, correct, wrong, blank, net, students(full_name)').eq('mock_exam_id', denemeId),
  ])

  const existing = new Map((resultsRes.data ?? []).map((r) => [r.student_id, r]))
  const rows = (studentsRes.data ?? []).map((s) => {
    const r = existing.get(s.id)
    return {
      studentId: s.id, fullName: s.full_name ?? '—',
      correct: r ? String(r.correct) : '', wrong: r ? String(r.wrong) : '', blank: r ? String(r.blank) : '',
    }
  })

  const ranking = (resultsRes.data ?? [])
    .map((r) => ({
      fullName: (r.students as unknown as { full_name: string } | null)?.full_name ?? '—',
      correct: r.correct, wrong: r.wrong, blank: r.blank, net: computeNet(r.correct, r.wrong, penalty),
    }))
    .sort((a, b) => b.net - a.net)

  const avgNet = ranking.length > 0 ? ranking.reduce((s, r) => s + r.net, 0) / ranking.length : 0

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <ButtonLink href={`/${slug}/denemeler`} variant="ghost" size="icon-sm" aria-label="Listeye dön"><ArrowLeft className="size-4" /></ButtonLink>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold">{exam.name}</h1>
              <Badge variant="outline" className="border-primary/20 bg-primary/15 text-primary-accent">{mockExamTypeLabel(exam.exam_type)}</Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              {formatDate(exam.exam_date)}
              {ranking.length > 0 && ` · ${ranking.length} katılım · Ort. net ${avgNet.toFixed(2)}`}
            </p>
          </div>
        </div>
        {canManage && <DenemeDialog tenantSlug={slug} today={exam.exam_date} deneme={exam} trigger="icon" showPenalty={showPenalty} />}
      </div>

      {/* Sıralama */}
      {showRanking && (
      <Card>
        <CardHeader><CardTitle className="text-base flex items-center gap-2"><Award className="size-4 text-muted-foreground" />Sıralama</CardTitle></CardHeader>
        <CardContent>
          {ranking.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">Henüz sonuç girilmedi.</p>
          ) : (
            <ol className="flex flex-col divide-y">
              {ranking.map((r, i) => (
                <li key={i} className="flex items-center gap-3 py-2 first:pt-0 last:pb-0">
                  <span className={cn('flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums',
                    i === 0 ? 'bg-amber-400/20 text-amber-600 dark:text-amber-400'
                    : i === 1 ? 'bg-zinc-400/20 text-zinc-600 dark:text-zinc-300'
                    : i === 2 ? 'bg-orange-400/20 text-orange-600 dark:text-orange-400'
                    : 'bg-muted text-muted-foreground')}>
                    {i < 3 ? <Medal className="size-3.5" /> : i + 1}
                  </span>
                  <Avatar className="size-7"><AvatarFallback className="text-[0.65rem]">{initials(r.fullName)}</AvatarFallback></Avatar>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{r.fullName}</span>
                  <span className="hidden sm:block text-xs text-muted-foreground tabular-nums">
                    {r.correct}D · {r.wrong}Y · {r.blank}B
                  </span>
                  <span className="w-16 text-right font-semibold tabular-nums">{r.net.toFixed(2)}</span>
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>
      )}

      {/* Sonuç girişi */}
      {canEnter && rows.length > 0 && (
        <div className="flex flex-col gap-3">
          <h2 className="text-sm font-medium text-muted-foreground">Sonuç girişi</h2>
          <SonucFormu tenantSlug={slug} denemeId={denemeId} penalty={penalty} initialRows={rows} />
        </div>
      )}
    </div>
  )
}
