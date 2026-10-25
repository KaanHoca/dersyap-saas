import { notFound } from 'next/navigation'
import { ArrowLeft, Award, Medal, Pencil } from 'lucide-react'

import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { ButtonLink } from '@/components/ui/button-link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { hasPermission, requireTenantContext } from '@/lib/auth/tenant-context'
import { createClient } from '@/lib/supabase/server'
import { formatDate } from '@/lib/format'
import { computeNet, examTypeLabel } from '@/lib/exams'
import { hasFeature } from '@/lib/modules/features'
import { cn } from '@/lib/utils'
import { SinavDialog } from '../sinav-dialog'
import { sinavCezasi } from '../ceza'
import { SonucFormu } from './sonuc-formu'

function initials(name: string | null): string {
  const p = (name ?? '').trim().split(/\s+/).filter(Boolean)
  if (!p.length) return '?'
  return ((p[0]![0] ?? '') + (p.length > 1 ? p[p.length - 1]![0] : '')).toLocaleUpperCase('tr-TR')
}

export default async function SinavDetayPage({ params }: PageProps<'/[tenant]/sinavlar/[sinavId]'>) {
  const { tenant: slug, sinavId } = await params
  const context = await requireTenantContext(slug)

  if (!hasPermission(context, 'performance.result.read')) {
    notFound()
  }
  const canManage = hasPermission(context, 'performance.exam.manage')
  const canEnter = hasPermission(context, 'performance.result.manage')
  const showPenalty = hasFeature(context, 'performance.penalty')
  const showRanking = hasFeature(context, 'performance.ranking')

  const supabase = await createClient()

  const { data: exam } = await supabase
    .from('exams')
    .select('id, name, exam_type, exam_date, total_questions, wrong_penalty, description')
    .eq('id', sinavId)
    .eq('tenant_id', context.tenant.id)
    .is('deleted_at', null)
    .single()

  if (!exam) notFound()

  // Ceza özelliği kapalıyken 0: net = doğru. Saklı net, kayıt anındaki cezayla
  // hesaplanmış olabilir; tutarlılık için gösterimde yeniden hesaplanır.
  const penalty = sinavCezasi(context, exam.wrong_penalty)

  const [studentsRes, resultsRes] = await Promise.all([
    supabase.from('students').select('id, full_name').eq('tenant_id', context.tenant.id).eq('status', 'active').is('deleted_at', null).order('full_name'),
    supabase.from('exam_results').select('student_id, correct, wrong, blank, net, students(full_name)').eq('exam_id', sinavId),
  ])

  const existing = new Map((resultsRes.data ?? []).map((r) => [r.student_id, r]))

  // Sonuç girişi için tüm aktif öğrenciler (mevcut sonuçlar dolu)
  const rows = (studentsRes.data ?? []).map((s) => {
    const r = existing.get(s.id)
    return {
      studentId: s.id,
      fullName: s.full_name ?? '—',
      correct: r ? String(r.correct) : '',
      wrong: r ? String(r.wrong) : '',
      blank: r ? String(r.blank) : '',
    }
  })

  // Sıralama tablosu (net'e göre azalan)
  const ranking = (resultsRes.data ?? [])
    .map((r) => ({
      studentId: r.student_id,
      fullName: (r.students as unknown as { full_name: string } | null)?.full_name ?? '—',
      correct: r.correct,
      wrong: r.wrong,
      blank: r.blank,
      net: computeNet(r.correct, r.wrong, penalty),
    }))
    .sort((a, b) => b.net - a.net)

  const avgNet = ranking.length > 0
    ? ranking.reduce((s, r) => s + r.net, 0) / ranking.length
    : 0

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <ButtonLink href={`/${slug}/sinavlar`} variant="ghost" size="icon-sm" aria-label="Listeye dön">
            <ArrowLeft className="size-4" />
          </ButtonLink>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold">{exam.name}</h1>
              <Badge variant="outline" className="border-primary/20 bg-primary/15 text-primary-accent">{examTypeLabel(exam.exam_type)}</Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              {formatDate(exam.exam_date)}
              {exam.total_questions ? ` · ${exam.total_questions} soru` : ''}
              {showPenalty ? ` · net = doğru − yanlış/${exam.wrong_penalty}` : ' · net = doğru'}
            </p>
          </div>
        </div>
        {canManage && (
          <SinavDialog tenantSlug={slug} exam={exam} trigger="icon" showPenalty={showPenalty} />
        )}
      </div>

      {/* Sıralama */}
      {showRanking && ranking.length > 0 && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">Sıralama</CardTitle>
            <span className="text-sm text-muted-foreground">Ortalama net: <span className="font-semibold text-foreground tabular-nums">{avgNet.toFixed(2)}</span></span>
          </CardHeader>
          <CardContent className="p-0">
            <ul className="flex flex-col divide-y">
              {ranking.map((r, i) => (
                <li key={r.studentId} className="flex items-center gap-3 px-4 py-2.5">
                  <span className={cn(
                    'flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
                    i === 0 ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                    : i === 1 ? 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    : i === 2 ? 'bg-orange-100 text-orange-800 dark:bg-orange-950/40 dark:text-orange-300'
                    : 'bg-muted text-muted-foreground',
                  )}>
                    {i < 3 ? <Medal className="size-3.5" /> : i + 1}
                  </span>
                  <Avatar className="size-8"><AvatarFallback className="text-xs">{initials(r.fullName)}</AvatarFallback></Avatar>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{r.fullName}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {r.correct}D · {r.wrong}Y · {r.blank}B
                  </span>
                  <span className="w-16 text-right text-sm font-semibold tabular-nums">{r.net.toFixed(2)}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Sonuç girişi */}
      {canEnter && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Pencil className="size-4 text-muted-foreground" />
              Sonuç girişi
            </CardTitle>
          </CardHeader>
          <CardContent>
            {rows.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-6 text-center text-sm text-muted-foreground">
                <Award className="size-8" />
                Aktif öğrenci yok. Önce öğrenci ekleyin.
              </div>
            ) : (
              <SonucFormu tenantSlug={slug} sinavId={sinavId} penalty={penalty} initialRows={rows} />
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
