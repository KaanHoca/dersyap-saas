import { notFound } from 'next/navigation'
import { Banknote, TrendingUp } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { hasPermission, requireModuleContext } from '@/lib/auth/tenant-context'
import { hasFeature } from '@/lib/modules/features'
import { createClient } from '@/lib/supabase/server'
import { formatCurrency } from '@/lib/format'
import { istanbulDateKey } from '@/lib/schedule'
import { rateTypeLabel, rateTypeUnit } from '@/lib/payroll'
import { moduleSetting } from '@/lib/modules/settings'
import { OranDialog } from './oran-dialog'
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

  const supabase = await createClient()
  const [earningsRes, staffRes, ratesRes] = await Promise.all([
    supabase.rpc('payroll_earnings', { p_tenant_id: context.tenant.id, p_start: start, p_end: end, p_include_scheduled: includeScheduled }),
    supabase.from('staff').select('id, full_name, staff_type').eq('tenant_id', context.tenant.id).is('deleted_at', null).eq('status', 'active').order('full_name'),
    supabase.from('payroll_rates').select('staff_id, rate_type, amount').eq('tenant_id', context.tenant.id),
  ])

  const earnings = new Map(
    (earningsRes.data ?? []).map((e) => [e.staff_id, e]),
  )
  const rates = new Map(
    (ratesRes.data ?? []).map((r) => [r.staff_id, { rate_type: r.rate_type, amount: Number(r.amount) }]),
  )
  const staff = staffRes.data ?? []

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
                {canManage && <TableHead className="w-10" />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {staff.map((s) => {
                const rate = rates.get(s.id)
                const e = earnings.get(s.id)
                return (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium">{s.full_name}</TableCell>
                    <TableCell>
                      {rate ? (
                        <span className="text-sm">
                          {formatCurrency(rate.amount, context.tenant.currency)}
                          <span className="text-xs text-muted-foreground"> {rateTypeUnit(rate.rate_type)}</span>
                          <Badge variant="outline" className="ml-2 text-[0.6rem] text-muted-foreground">{rateTypeLabel(rate.rate_type)}</Badge>
                        </span>
                      ) : (
                        <span className="text-sm text-muted-foreground">Tanımsız</span>
                      )}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell text-center tabular-nums text-sm text-muted-foreground">
                      {e?.session_count ?? 0}
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-center tabular-nums text-sm text-muted-foreground">
                      {e ? Number(e.total_hours ?? 0) : 0}
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {rate ? formatCurrency(Number(e?.earning ?? 0), context.tenant.currency) : '—'}
                    </TableCell>
                    {canManage && (
                      <TableCell className="text-right">
                        <OranDialog
                          tenantSlug={slug}
                          staffId={s.id}
                          staffName={s.full_name ?? '—'}
                          rateType={rate?.rate_type ?? null}
                          amount={rate?.amount ?? null}
                          defaultRateType={defaultRateType}
                          showRateTypes={showRateTypes}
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
