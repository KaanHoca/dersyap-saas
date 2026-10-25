import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Target, ChevronRight, Users } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { hasPermission, requireTenantContext } from '@/lib/auth/tenant-context'
import { createClient } from '@/lib/supabase/server'
import { formatDate } from '@/lib/format'
import { istanbulDateKey } from '@/lib/schedule'
import { mockExamTypeLabel } from '@/lib/mock-exams'
import { hasFeature } from '@/lib/modules/features'
import { moduleSetting } from '@/lib/modules/settings'
import { DenemeDialog } from './deneme-dialog'

type DenemeRow = {
  id: string
  name: string
  exam_type: string
  exam_date: string
  total_questions: number | null
  wrong_penalty: number
  description: string | null
  mock_exam_results: { count: number }[]
}

export default async function DenemelerPage({ params }: PageProps<'/[tenant]/denemeler'>) {
  const { tenant: slug } = await params
  const context = await requireTenantContext(slug)
  if (!hasPermission(context, 'mock_exams.result.read')) notFound()

  const canManage = hasPermission(context, 'mock_exams.exam.manage')
  const today = istanbulDateKey(new Date())
  const defaultType = moduleSetting<string>(context, 'mock_exams', 'default_exam_type')
  const showPenalty = hasFeature(context, 'mock_exams.penalty')
  // default_penalty ayarı mock_exams.penalty'ye bağlı; kapalıyken alan zaten yok.
  const defaultPenalty = showPenalty ? moduleSetting<number>(context, 'mock_exams', 'default_penalty') : undefined

  const supabase = await createClient()
  const { data } = await supabase
    .from('mock_exams')
    .select('id, name, exam_type, exam_date, total_questions, wrong_penalty, description, mock_exam_results(count)')
    .eq('tenant_id', context.tenant.id)
    .is('deleted_at', null)
    .order('exam_date', { ascending: false })

  const denemeler = (data ?? []) as unknown as DenemeRow[]

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Deneme Sınavı Analizi</h1>
          <p className="text-sm text-muted-foreground">
            {denemeler.length > 0 ? `${denemeler.length} deneme` : 'Henüz deneme yok'}
          </p>
        </div>
        {canManage && <DenemeDialog tenantSlug={slug} today={today} defaultType={defaultType} defaultPenalty={defaultPenalty} showPenalty={showPenalty} />}
      </div>

      {denemeler.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-muted/20 py-16 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground ring-1 ring-border shadow-sm">
            <Target className="size-6 text-muted-foreground" />
          </span>
          <p className="font-medium">Henüz deneme yok</p>
          <p className="max-w-md text-sm text-muted-foreground">
            Deneme sınavı oluşturun, öğrenci sonuçlarını girin; net ve sıralama otomatik hesaplanır.
          </p>
          {canManage && <DenemeDialog tenantSlug={slug} today={today} defaultType={defaultType} defaultPenalty={defaultPenalty} showPenalty={showPenalty} />}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {denemeler.map((d) => (
            <Link key={d.id} href={`/${slug}/denemeler/${d.id}`}>
              <Card className="transition-all hover:border-primary/40 hover:shadow-md">
                <CardContent className="flex items-center gap-3 p-4">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary-accent">
                    <Target className="size-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{d.name}</div>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Badge variant="outline" className="text-[0.6rem] border-primary/20 bg-primary/10 text-primary-accent">{mockExamTypeLabel(d.exam_type)}</Badge>
                      <span>{formatDate(d.exam_date)}</span>
                      <span className="inline-flex items-center gap-1"><Users className="size-3" />{d.mock_exam_results?.[0]?.count ?? 0}</span>
                    </div>
                  </div>
                  <ChevronRight className="size-4 text-muted-foreground" />
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
