import { notFound } from 'next/navigation'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { hasPermission, requireModuleContext } from '@/lib/auth/tenant-context'
import { formatLongDate } from '@/lib/format'
import { istanbulDateKey } from '@/lib/schedule'
import { createClient } from '@/lib/supabase/server'
import { ResmiTatilAnahtari, TatilDialog, TatilSil } from './tatil-aksiyonlar'

export default async function TatillerPage({ params }: PageProps<'/[tenant]/takvim/tatiller'>) {
  const { tenant: slug } = await params
  const context = await requireModuleContext(slug, 'scheduling')
  if (!hasPermission(context, 'scheduling.session.manage')) notFound()

  const supabase = await createClient()
  const [{ data }, istisnaRes] = await Promise.all([
    supabase
      .from('holidays')
      .select('id, tenant_id, name, holiday_date, is_recurring')
      .or(`tenant_id.eq.${context.tenant.id},tenant_id.is.null`)
      .order('holiday_date'),
    supabase.from('holiday_opt_outs').select('holiday_id').eq('tenant_id', context.tenant.id),
  ])
  const acikResmi = new Set((istisnaRes.data ?? []).map((o) => o.holiday_id))
  const today = istanbulDateKey(new Date())
  const kurum = (data ?? []).filter((h) => h.tenant_id && (h.is_recurring || h.holiday_date >= today))
  const gecmis = (data ?? []).filter((h) => h.tenant_id && !h.is_recurring && h.holiday_date < today).slice(-10)
  const resmi = (data ?? []).filter((h) => !h.tenant_id)

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Tatil Günleri</h1>
          <p className="text-sm text-muted-foreground">Bu günlerde haftalık dersler üretilmez.</p>
        </div>
        <TatilDialog tenantSlug={slug} />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">Kurum tatilleri</CardTitle></CardHeader>
          <CardContent className="flex flex-col divide-y">
            {kurum.length === 0 && <p className="py-2 text-sm text-muted-foreground">Yaklaşan kurum tatili yok. Dini bayramları ve kurum kapanışlarını buraya ekleyin.</p>}
            {kurum.map((h) => (
              <div key={h.id} className="flex items-center gap-3 py-2 first:pt-0 last:pb-0">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium">{h.name}</div>
                  <div className="text-xs text-muted-foreground">{formatLongDate(h.holiday_date)}</div>
                </div>
                {h.is_recurring && <Badge variant="outline">Her yıl</Badge>}
                <TatilSil tenantSlug={slug} id={h.id} />
              </div>
            ))}
            {gecmis.length > 0 && (
              <p className="pt-3 text-xs text-muted-foreground">Geçmiş: {gecmis.map((h) => h.name).join(', ')}</p>
            )}
          </CardContent>
        </Card>
        <Card id="resmi-tatiller" className="scroll-mt-20">
          <CardHeader>
            <CardTitle className="text-base">Resmî tatiller</CardTitle>
            <p className="text-xs text-muted-foreground">
              Açık anahtar: kurum o gün kapalı, ders üretilmez. Çalıştığınız tatillerin anahtarını kapatın.
            </p>
          </CardHeader>
          <CardContent className="flex flex-col divide-y">
            {resmi.map((h) => {
              const kapali = !acikResmi.has(h.id)
              return (
                <div key={h.id} className="flex items-center gap-3 py-2 text-sm first:pt-0 last:pb-0">
                  <div className="min-w-0 flex-1">
                    <div className={kapali ? undefined : 'text-muted-foreground'}>{h.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${h.holiday_date}T00:00:00Z`))}
                      {kapali ? ' · Kapalı' : ' · Açığız, ders var'}
                    </div>
                  </div>
                  <ResmiTatilAnahtari key={`${h.id}-${kapali}`} tenantSlug={slug} id={h.id} ad={h.name} kapali={kapali} />
                </div>
              )
            })}
            <p className="pt-3 text-xs text-muted-foreground">
              Değişiklik yeni üretilen dersleri etkiler; o güne önceden konmuş dersler kendiliğinden eklenmez ya da silinmez.
              Dini bayramlar her yıl değiştiği için kurum tatili olarak eklenmelidir.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
