import { notFound } from 'next/navigation'
import { Banknote, ListChecks, TrendingUp } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { hasPermission, requireModuleContext, term } from '@/lib/auth/tenant-context'
import { hasFeature } from '@/lib/modules/features'
import { createClient } from '@/lib/supabase/server'
import { formatCurrency } from '@/lib/format'
import { istanbulDateKey } from '@/lib/schedule'
import { rateTypeLabel, rateTypeUnit } from '@/lib/payroll'
import { moduleSetting } from '@/lib/modules/settings'
import { ButtonLink } from '@/components/ui/button-link'
import { OranDialog, type OranSatiri } from './oran-dialog'
import { AySecici } from './ay-secici'

function monthBounds(ay: string): { start: string; end: string } {
  const [y, m] = ay.split('-').map(Number)
  const last = new Date(y!, m!, 0).getDate() // m 1-tabanlı → ayın son günü
  return { start: `${ay}-01`, end: `${ay}-${String(last).padStart(2, '0')}` }
}

export default async function HakedisPage({ params, searchParams }: PageProps<'/[tenant]/hakedis'>) {
  const { tenant: slug } = await params
  const sp = await searchParams
  const context = await requireModuleContext(slug, 'payroll')
  if (!hasPermission(context, 'payroll.earning.read')) notFound()

  const canManage = hasPermission(context, 'payroll.rate.manage')
  const ay = typeof sp.ay === 'string' && /^\d{4}-\d{2}$/.test(sp.ay) ? sp.ay : istanbulDateKey(new Date()).slice(0, 7)
  const { start, end } = monthBounds(ay)
  const includeScheduled = moduleSetting<boolean>(context, 'payroll', 'count_scheduled')
  const showRateTypes = hasFeature(context, 'payroll.rate_types')
  // Ücret türü ayarı yalnızca saatlik/aylık özelliği açıkken uygulanır.
  const defaultRateType = showRateTypes
    ? moduleSetting<string>(context, 'payroll', 'default_rate_type')
    : 'per_session'

  const showRules = hasFeature(context, 'payroll.rate_rules')
  const showDetails = hasFeature(context, 'payroll.session_details')
  const payOnNoShow = moduleSetting<boolean>(context, 'payroll', 'pay_on_no_show')
  const payOnLateCancel = moduleSetting<boolean>(context, 'payroll', 'pay_on_late_cancel')
  const evetHayir = (v: boolean) => (v ? 'Evet' : 'Hayır')

  const supabase = await createClient()
  const [earningsRes, staffRes, ratesRes, subjectsRes] = await Promise.all([
    supabase.rpc('payroll_earnings', { p_tenant_id: context.tenant.id, p_start: start, p_end: end, p_include_scheduled: includeScheduled }),
    supabase.from('staff').select('id, full_name, staff_type').eq('tenant_id', context.tenant.id).is('deleted_at', null).eq('status', 'active').order('full_name'),
    supabase.from('payroll_rates').select('id, staff_id, subject_id, session_minutes, rate_type, amount, effective_from').eq('tenant_id', context.tenant.id).order('effective_from', { ascending: false }),
    showRules && canManage
      ? supabase.from('subjects').select('id, name').eq('tenant_id', context.tenant.id).eq('is_active', true).order('name')
      : Promise.resolve({ data: [] as { id: string; name: string }[] }),
  ])
  const subjects = subjectsRes.data ?? []
  const subjectLabel = term(context, 'subject', 'Branş')
  const today = istanbulDateKey(new Date())

  const earnings = new Map(
    (earningsRes.data ?? []).map((e) => [e.staff_id, e]),
  )
  const rates = new Map<string, (OranSatiri & { staffId: string })[]>()
  for (const r of ratesRes.data ?? []) {
    const liste = rates.get(r.staff_id) ?? []
    liste.push({
      id: r.id,
      staffId: r.staff_id,
      rateType: r.rate_type,
      amount: Number(r.amount),
      subjectId: r.subject_id,
      sessionMinutes: r.session_minutes,
      effectiveFrom: r.effective_from,
    })
    rates.set(r.staff_id, liste)
  }
  // Öğretmenler oranı olmasa da listelenir; diğer personel yalnız oranı ya da hak edişi varsa.
  const staff = (staffRes.data ?? []).filter(
    (s) => s.staff_type === 'teacher' || rates.has(s.id) || earnings.has(s.id),
  )

  const toplam = (earningsRes.data ?? []).reduce((s, e) => s + Number(e.earning ?? 0), 0)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Öğretmen Hak Ediş</h1>
          <p className="text-sm text-muted-foreground">Tamamlanmış derslere göre dönemsel hak ediş.</p>
        </div>
        <AySecici value={ay} />
      </div>

      <p className="text-xs text-muted-foreground">
        Öğrenci gelmediğinde ödenir: {evetHayir(payOnNoShow)} · Geç iptalde ödenir: {evetHayir(payOnLateCancel)} · Planlanan dersler sayılır: {evetHayir(includeScheduled)}
      </p>

      <Card>
        <CardContent className="flex items-center gap-3 p-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary-accent">
            <TrendingUp className="size-5" />
          </span>
          <div>
            <div className="text-xs text-muted-foreground">Dönem toplamı</div>
            <div className="text-xl font-semibold tabular-nums">{formatCurrency(toplam, context.tenant.currency)}</div>
          </div>
        </CardContent>
      </Card>

      {staff.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-muted/20 py-16 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground ring-1 ring-border shadow-sm">
            <Banknote className="size-6 text-muted-foreground" />
          </span>
          <p className="font-medium">Personel bulunamadı</p>
          <p className="max-w-md text-sm text-muted-foreground">Önce personel ekleyin; ardından ücret oranı tanımlayıp hak ediş hesaplayın.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border shadow-xs">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40">
                <TableHead>Personel</TableHead>
                <TableHead>Ücret oranı</TableHead>
                <TableHead className="hidden sm:table-cell text-center">Ders</TableHead>
                <TableHead className="hidden md:table-cell text-center">Saat</TableHead>
                <TableHead className="text-right">Hak ediş</TableHead>
                {showDetails && <TableHead className="w-10" />}
                {canManage && <TableHead className="w-10" />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {staff.map((s) => {
                const sRates = rates.get(s.id) ?? []
                const e = earnings.get(s.id)
                const rate = sRates.length === 1 ? sRates[0] : undefined
                const karma = e?.rate_type === 'mixed' || sRates.length > 1
                return (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium">{s.full_name}</TableCell>
                    <TableCell>
                      {karma ? (
                        <span className="text-sm">
                          <Badge variant="outline" className="text-[0.6rem] text-muted-foreground">Karma</Badge>
                          <span className="text-xs text-muted-foreground"> {sRates.length} oran</span>
                        </span>
                      ) : rate ? (
                        <span className="text-sm">
                          {formatCurrency(rate.amount, context.tenant.currency)}
                          <span className="text-xs text-muted-foreground"> {rateTypeUnit(rate.rateType)}</span>
                          <Badge variant="outline" className="ml-2 text-[0.6rem] text-muted-foreground">{rateTypeLabel(rate.rateType)}</Badge>
                        </span>
                      ) : (
                        <span className="text-sm text-muted-foreground">Oran tanımlı değil</span>
                      )}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell text-center tabular-nums text-sm text-muted-foreground">
                      {e?.session_count ?? 0}
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-center tabular-nums text-sm text-muted-foreground">
                      {e ? Number(e.total_hours ?? 0) : 0}
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {sRates.length > 0 ? formatCurrency(Number(e?.earning ?? 0), context.tenant.currency) : '—'}
                    </TableCell>
                    {showDetails && (
                      <TableCell className="text-right">
                        {sRates.length > 0 && (
                          <ButtonLink href={`/${slug}/hakedis/${s.id}?ay=${ay}`} variant="ghost" size="sm">
                            <ListChecks className="size-4" />Döküm
                          </ButtonLink>
                        )}
                      </TableCell>
                    )}
                    {canManage && (
                      <TableCell className="text-right">
                        <OranDialog
                          tenantSlug={slug}
                          staffId={s.id}
                          staffName={s.full_name ?? '—'}
                          rates={sRates}
                          subjects={subjects}
                          subjectLabel={subjectLabel}
                          currency={context.tenant.currency}
                          today={today}
                          defaultRateType={defaultRateType}
                          showRateTypes={showRateTypes}
                          showRules={showRules}
                        />
                      </TableCell>
                    )}
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
