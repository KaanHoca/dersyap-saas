import Link from 'next/link'
import { notFound } from 'next/navigation'
import { TrendingUp, Users } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { hasPermission, requireTenantContext } from '@/lib/auth/tenant-context'
import { hasFeature } from '@/lib/modules/features'
import { createClient } from '@/lib/supabase/server'
import { formatDate } from '@/lib/format'
import { examTypeLabel } from '@/lib/exams'
import { SinavDialog } from './sinav-dialog'

type Exam = {
  id: string
  name: string
  exam_type: string
  exam_date: string
  total_questions: number | null
  result_count: number
}

export default async function SinavlarPage({ params }: PageProps<'/[tenant]/sinavlar'>) {
  const { tenant: slug } = await params
  const context = await requireTenantContext(slug)

  if (!hasPermission(context, 'performance.result.read')) {
    notFound()
  }
  const canManage = hasPermission(context, 'performance.exam.manage')
  const showPenalty = hasFeature(context, 'performance.penalty')

  const supabase = await createClient()
  const { data } = await supabase
    .from('exams')
    .select('id, name, exam_type, exam_date, total_questions, exam_results(count)')
    .eq('tenant_id', context.tenant.id)
    .is('deleted_at', null)
    .order('exam_date', { ascending: false })

  const exams: Exam[] = (data ?? []).map((e) => ({
    ...e,
    result_count: (e.exam_results as unknown as Array<{ count: number }>)?.[0]?.count ?? 0,
  }))

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Sınavlar</h1>
          <p className="text-sm text-muted-foreground">
            {exams.length > 0 ? `${exams.length} sınav` : 'Henüz sınav yok'}
          </p>
        </div>
        {canManage && <SinavDialog tenantSlug={slug} showPenalty={showPenalty} />}
      </div>

      {exams.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-muted/20 py-16 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground ring-1 ring-border shadow-sm">
            <TrendingUp className="size-6 text-muted-foreground" />
          </span>
          <p className="font-medium">Henüz sınav yok</p>
          <p className="max-w-md text-sm text-muted-foreground">
            Deneme veya gerçek sınav tanımlayın, ardından öğrenci sonuçlarını girip net ve
            sıralamayı takip edin.
          </p>
          {canManage && <SinavDialog tenantSlug={slug} showPenalty={showPenalty} />}
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {exams.map((e) => (
            <Link key={e.id} href={`/${slug}/sinavlar/${e.id}`}>
              <Card className="h-full transition-all hover:border-primary/40 hover:shadow-md">
                <CardContent className="flex flex-col gap-2 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate font-medium">{e.name}</div>
                      <div className="text-xs text-muted-foreground">{formatDate(e.exam_date)}</div>
                    </div>
                    <Badge variant="outline" className="shrink-0 border-primary/20 bg-primary/15 text-primary-accent">
                      {examTypeLabel(e.exam_type)}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Users className="size-3.5" />
                      {e.result_count} sonuç
                    </span>
                    {e.total_questions && <span>{e.total_questions} soru</span>}
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
