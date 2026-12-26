import Link from 'next/link'
import { Building2, TrendingUp, Users, Sparkles } from 'lucide-react'

import { Card, CardContent } from '@/components/ui/card'
import { createClient } from '@/lib/supabase/server'
import { formatCurrency, formatDate } from '@/lib/format'
import { fetchAdminTenants, fetchPlatformSummary } from '@/lib/platform'
import { KiraciKontrol } from './kiraci-kontrol'

export const metadata = { title: 'Kiracılar' }

/** Özet metrik kartı. */
function Metrik({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof Building2
  label: string
  value: string
  hint?: string
}) {
  return (
    <Card>
      <CardContent className="flex items-center gap-3 p-4">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary-accent">
          <Icon className="size-5" />
        </span>
        <div>
          <div className="text-xs text-muted-foreground">{label}</div>
          <div className="text-xl font-semibold tabular-nums">{value}</div>
          {hint && <div className="text-[0.7rem] text-muted-foreground">{hint}</div>}
        </div>
      </CardContent>
    </Card>
  )
}

export default async function YonetimPage() {
  const [summary, tenants, plansRes] = await Promise.all([
    fetchPlatformSummary(),
    fetchAdminTenants(),
    (await createClient())
      .from('plans')
      .select('code, name, monthly_price')
      .eq('is_active', true)
      .order('sort_order'),
  ])

  const plans = (plansRes.data ?? []).map((p) => ({ code: p.code, name: p.name }))

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Kiracılar</h1>
        <p className="text-sm text-muted-foreground">Platformdaki tüm kurumlar, planları ve durumları.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metrik icon={Building2} label="Toplam kiracı" value={String(summary?.tenant_total ?? 0)} />
        <Metrik
          icon={Users}
          label="Aktif / Deneme"
          value={`${summary?.active ?? 0} / ${summary?.trial ?? 0}`}
          hint={`${summary?.inactive ?? 0} pasif`}
        />
        <Metrik
          icon={TrendingUp}
          label="Tahmini MRR"
          value={formatCurrency(summary?.mrr ?? 0, 'TRY')}
          hint="Aktif abonelikler (plan + ücretli eklenti)"
        />
        <Metrik icon={Sparkles} label="Plan sayısı" value={String(plans.length)} />
      </div>

      <div className="overflow-x-auto rounded-lg bg-background shadow-xs">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
              <th className="p-3 font-medium">Kurum</th>
              <th className="p-3 font-medium">Öğrenci</th>
              <th className="p-3 font-medium">Personel</th>
              <th className="p-3 font-medium">Eklenti</th>
              <th className="p-3 font-medium">Plan</th>
              <th className="p-3 font-medium">Statü</th>
              <th className="p-3 font-medium">Oluşturma</th>
            </tr>
          </thead>
          <tbody>
            {tenants.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-muted-foreground">
                  Kiracı bulunamadı.
                </td>
              </tr>
            ) : (
              tenants.map((t) => (
                <tr key={t.id} className="border-b last:border-0">
                  <td className="p-3">
                    <Link href={`/yonetim/kurumlar/${t.id}`} className="font-medium hover:underline">
                      {t.name}
                    </Link>
                    <div className="text-xs text-muted-foreground">/{t.slug}</div>
                  </td>
                  <td className="p-3 tabular-nums">{t.student_count}</td>
                  <td className="p-3 tabular-nums">{t.staff_count}</td>
                  <td className="p-3 tabular-nums">{t.addon_count}</td>
                  <td className="p-3">
                    <KiraciKontrol
                      tenantId={t.id}
                      kind="plan"
                      current={t.plan_code ?? ''}
                      plans={plans}
                    />
                  </td>
                  <td className="p-3">
                    <KiraciKontrol tenantId={t.id} kind="status" current={t.status} plans={plans} />
                  </td>
                  <td className="p-3 text-xs text-muted-foreground">{formatDate(t.created_at)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
