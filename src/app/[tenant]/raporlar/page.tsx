import { notFound } from 'next/navigation'
import { CalendarCheck, Layers, TrendingUp, Users } from 'lucide-react'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { hasPermission, isModuleEnabled, requireTenantContext, term } from '@/lib/auth/tenant-context'
import { hasFeature } from '@/lib/modules/features'
import { createClient } from '@/lib/supabase/server'
import { formatCurrency } from '@/lib/format'
import { studentStatusMeta } from '@/lib/students'
import { cn } from '@/lib/utils'

type ReportData = {
  student_status: Record<string, number>
  student_sources: { source: string; count: number }[]
  monthly_collection: { month: string; total: number }[]
  group_fill: { name: string; enrolled: number; capacity: number | null }[]
  attendance: { present: number; total: number }
}

const AYLAR = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara']
function ayEtiket(ym: string): string {
  const [, m] = ym.split('-')
  return AYLAR[Number(m) - 1] ?? ym
}

export default async function RaporlarPage({ params }: PageProps<'/[tenant]/raporlar'>) {
  const { tenant: slug } = await params
  const context = await requireTenantContext(slug)

  if (!hasPermission(context, 'reports.dashboard.read')) {
    notFound()
  }

  const supabase = await createClient()
  const { data } = await supabase.rpc('get_reports_summary', { p_tenant_id: context.tenant.id })
  const rapor = (data ?? {}) as ReportData

  // Rapor kartları ilgili modül/özellik ve izin açıkken görünür.
  const finans = isModuleEnabled(context, 'finance') && hasPermission(context, 'finance.payment.read')
  const doluluk = hasFeature(context, 'academics.capacity')
  const devam = hasFeature(context, 'scheduling.attendance')
  const kaynak = hasFeature(context, 'students.source')
  const currency = context.tenant.currency
  const studentTerm = term(context, 'student', 'Öğrenci')
  const groupTerm = term(context, 'class_group', 'Grup')

  const totalStudents = Object.values(rapor.student_status ?? {}).reduce((s, n) => s + n, 0)
  const attendanceRate = rapor.attendance?.total > 0
    ? Math.round((rapor.attendance.present / rapor.attendance.total) * 100)
    : null
  const maxMonthly = Math.max(1, ...(rapor.monthly_collection ?? []).map((m) => m.total))
  const maxSource = Math.max(1, ...(rapor.student_sources ?? []).map((s) => s.count))

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Raporlar</h1>
        <p className="text-sm text-muted-foreground">Kurumunuzun analitik özeti</p>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Öğrenci durum dağılımı */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base flex items-center gap-2"><Users className="size-4 text-muted-foreground" />{studentTerm} durumu</CardTitle>
            <span className="text-sm text-muted-foreground">Toplam {totalStudents}</span>
          </CardHeader>
          <CardContent className="flex flex-col gap-2.5">
            {totalStudents === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">Veri yok.</p>
            ) : (
              Object.entries(rapor.student_status ?? {})
                .sort((a, b) => b[1] - a[1])
                .map(([status, count]) => {
                  const meta = studentStatusMeta(status)
                  const pct = Math.round((count / totalStudents) * 100)
                  return (
                    <div key={status} className="flex items-center gap-3">
                      <span className="w-20 shrink-0 text-sm">{meta.label}</span>
                      <div className="h-5 flex-1 overflow-hidden rounded bg-muted">
                        <div className="flex h-full items-center rounded bg-primary/70 px-2 text-[0.7rem] font-medium text-primary-foreground" style={{ width: `${Math.max(pct, 6)}%` }}>
                          {count}
                        </div>
                      </div>
                      <span className="w-10 shrink-0 text-right text-xs text-muted-foreground tabular-nums">%{pct}</span>
                    </div>
                  )
                })
            )}
          </CardContent>
        </Card>

        {/* Aylık tahsilat */}
        {finans && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2"><TrendingUp className="size-4 text-muted-foreground" />Aylık tahsilat</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex h-40 items-end justify-between gap-2">
                {(rapor.monthly_collection ?? []).map((m) => {
                  const h = Math.round((m.total / maxMonthly) * 100)
                  return (
                    <div key={m.month} className="flex flex-1 flex-col items-center gap-1">
                      <div className="flex w-full flex-1 items-end">
                        <div className="w-full rounded-t bg-primary transition-all" style={{ height: `${Math.max(h, 2)}%` }} title={formatCurrency(m.total, currency)} />
                      </div>
                      <span className="text-[0.65rem] text-muted-foreground">{ayEtiket(m.month)}</span>
                    </div>
                  )
                })}
              </div>
              <p className="mt-2 text-center text-xs text-muted-foreground">
                En yüksek: {formatCurrency(maxMonthly, currency)}
              </p>
            </CardContent>
          </Card>
        )}

        {/* Doluluk */}
        {doluluk && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2"><Layers className="size-4 text-muted-foreground" />{groupTerm} doluluğu</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2.5">
              {(rapor.group_fill ?? []).length === 0 ? (
                <p className="py-4 text-center text-sm text-muted-foreground">Aktif {groupTerm.toLocaleLowerCase('tr-TR')} yok.</p>
              ) : (
                (rapor.group_fill ?? []).map((g) => {
                  const pct = g.capacity ? Math.min(100, Math.round((g.enrolled / g.capacity) * 100)) : 0
                  const full = g.capacity != null && g.enrolled >= g.capacity
                  return (
                    <div key={g.name} className="flex items-center gap-3">
                      <span className="w-28 shrink-0 truncate text-sm" title={g.name}>{g.name}</span>
                      <div className="h-5 flex-1 overflow-hidden rounded bg-muted">
                        <div className={cn('h-full rounded', full ? 'bg-amber-500' : 'bg-primary/70')} style={{ width: g.capacity ? `${Math.max(pct, 4)}%` : '0%' }} />
                      </div>
                      <span className="w-14 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
                        {g.enrolled}{g.capacity ? `/${g.capacity}` : ''}
                      </span>
                    </div>
                  )
                })
              )}
            </CardContent>
          </Card>
        )}

        {/* Devam oranı + kaynak */}
        {(devam || kaynak) && (
          <div className="flex flex-col gap-5">
            {devam && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2"><CalendarCheck className="size-4 text-muted-foreground" />Devam oranı (son 30 gün)</CardTitle>
                </CardHeader>
                <CardContent>
                  {attendanceRate === null ? (
                    <p className="py-2 text-center text-sm text-muted-foreground">Yoklama verisi yok.</p>
                  ) : (
                    <div className="flex items-end gap-3">
                      <span className={cn('text-4xl font-semibold tabular-nums', attendanceRate >= 80 ? 'text-emerald-600 dark:text-emerald-400' : attendanceRate >= 60 ? 'text-amber-600 dark:text-amber-400' : 'text-rose-600 dark:text-rose-400')}>
                        %{attendanceRate}
                      </span>
                      <span className="pb-1 text-sm text-muted-foreground">
                        {rapor.attendance.present} / {rapor.attendance.total} katılım
                      </span>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {kaynak && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">{studentTerm} kaynağı</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-2">
                  {(rapor.student_sources ?? []).length === 0 ? (
                    <p className="py-2 text-center text-sm text-muted-foreground">Veri yok.</p>
                  ) : (
                    (rapor.student_sources ?? []).slice(0, 6).map((s) => (
                      <div key={s.source} className="flex items-center gap-3 text-sm">
                        <span className="w-32 shrink-0 truncate" title={s.source}>{s.source}</span>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                          <div className="h-full rounded-full bg-primary/60" style={{ width: `${Math.round((s.count / maxSource) * 100)}%` }} />
                        </div>
                        <span className="w-8 shrink-0 text-right text-xs text-muted-foreground tabular-nums">{s.count}</span>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
