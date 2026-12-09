import Link from 'next/link'
import { ArrowLeft, Receipt } from 'lucide-react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { hasPermission, isModuleEnabled, requireFeature, requireTenantContext } from '@/lib/auth/tenant-context'
import { addDaysToKey, istanbulDateKey } from '@/lib/schedule'
import { createClient } from '@/lib/supabase/server'
import { FaturalaForm } from './faturala-formu'
import { notFound } from 'next/navigation'

const TARIH = /^\d{4}-\d{2}-\d{2}$/

export default async function DersBasiPage({ params, searchParams }: PageProps<'/[tenant]/paketler/ders-basi'>) {
  const { tenant: slug } = await params
  const sp = await searchParams
  const context = await requireTenantContext(slug)
  requireFeature(context, 'lesson_packages.pay_per_lesson')
  if (!hasPermission(context, 'lesson_packages.billing.manage')) notFound()

  const canContract = isModuleEnabled(context, 'finance') && hasPermission(context, 'finance.contract.manage')

  // Varsayılan dönem: geçen ayın ilk ve son günü.
  const today = istanbulDateKey(new Date())
  const buAyBasi = `${today.slice(0, 8)}01`
  const gecenAySonu = addDaysToKey(buAyBasi, -1)
  const gecenAyBasi = `${gecenAySonu.slice(0, 8)}01`

  const basParam = typeof sp.bas === 'string' && TARIH.test(sp.bas) ? sp.bas : gecenAyBasi
  const bitParam = typeof sp.bit === 'string' && TARIH.test(sp.bit) ? sp.bit : gecenAySonu

  const supabase = await createClient()
  let satirlar: { student_id: string; student_name: string; lesson_count: number; amount: number }[] = []
  let hata = ''
  if (basParam > bitParam) {
    hata = 'Başlangıç tarihi bitişten sonra olamaz.'
  } else {
    const { data, error } = await supabase.rpc('preview_lesson_billing', {
      p_tenant_id: context.tenant.id,
      p_from: basParam,
      p_to: bitParam,
    })
    if (error) {
      hata = error.code === 'P0001' || error.code === '22023' ? error.message
        : error.code === '42501' ? 'Bu işlem için yetkiniz yok.' : 'Önizleme alınamadı.'
    } else satirlar = data ?? []
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Ders başı ücretlendirme</h1>
          <p className="text-sm text-muted-foreground">Dönemde yapılan dersleri ücret sözleşmesine dönüştürün.</p>
        </div>
        <Link href={`/${slug}/paketler`} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" />Ders paketleri
        </Link>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Dönem</CardTitle></CardHeader>
        <CardContent className="flex flex-col gap-3">
          <form method="get" className="flex flex-wrap items-end gap-3">
            <div className="grid gap-2">
              <Label htmlFor="bas">Başlangıç</Label>
              <Input id="bas" name="bas" type="date" defaultValue={basParam} required />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="bit">Bitiş</Label>
              <Input id="bit" name="bit" type="date" defaultValue={bitParam} required />
            </div>
            <Button type="submit" variant="outline"><Receipt className="size-4" />Önizle</Button>
          </form>
          <p className="text-xs text-muted-foreground">
            Yalnızca ders ücreti tanımlı (bireysel derste &quot;ders başı ücret&quot;) derslerden, paketten düşülmemiş ve
            daha önce faturalanmamış olanlar sayılır. Gelmedi ve geç iptal kuralları Ayarlar &gt; Modüller &gt;
            Ders Paketleri bölümünden değiştirilir.
          </p>
        </CardContent>
      </Card>

      {hata ? (
        <Alert variant="destructive"><AlertDescription>{hata}</AlertDescription></Alert>
      ) : (
        <FaturalaForm
          key={`${basParam}_${bitParam}`}
          tenantSlug={slug}
          bas={basParam}
          bit={bitParam}
          satirlar={satirlar}
          defaultDue={today}
          currency={context.tenant.currency}
          canContract={canContract}
        />
      )}
    </div>
  )
}
