import { notFound } from 'next/navigation'

import { Badge } from '@/components/ui/badge'
import { ButtonLink } from '@/components/ui/button-link'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { hasPermission, requireTenantContext } from '@/lib/auth/tenant-context'
import { createClient } from '@/lib/supabase/server'
import { hasFeature } from '@/lib/modules/features'
import { moduleSetting } from '@/lib/modules/settings'
import { OLAY_ETIKETLERI, YER_TUTUCULAR } from '../etiketler'
import { SablonDialog, VarsayilanaDon } from './sablon-aksiyonlar'

type Sablon = {
  event_code: string | null
  subject: string | null
  body: string
  is_active: boolean
}

/** Yerleşik metinler (migration'daki private.default_message_template ile aynı). */
const VARSAYILANLAR: Record<string, { subject: string; body: string }> = {
  session_cancelled: {
    subject: '{{kurum}}: ders iptali',
    body: 'Merhaba {{alici}}, {{ogrenci}} için {{tarih}} {{saat}} tarihli {{ders}} dersi iptal edilmiştir. {{not}}',
  },
  makeup_scheduled: {
    subject: '{{kurum}}: telafi dersi',
    body: 'Merhaba {{alici}}, {{ogrenci}} için {{ders}} telafi dersi {{tarih}} {{saat}} olarak planlanmıştır.',
  },
  lesson_reminder: {
    subject: '{{kurum}}: ders hatırlatma',
    body: 'Merhaba {{alici}}, {{ogrenci}} için {{ders}} dersi {{tarih}} {{saat}}. Görüşmek üzere!',
  },
  package_low: {
    subject: '{{kurum}}: ders paketi',
    body: 'Merhaba {{alici}}, {{ogrenci}} için "{{paket}}" paketinde {{kalan}} ders hakkı kaldı.',
  },
  installment_overdue: {
    subject: '{{kurum}}: ödeme hatırlatma',
    body: 'Merhaba {{alici}}, {{ogrenci}} için {{vade}} vadeli {{tutar}} tutarındaki ödeme gecikmiştir. Bilginize.',
  },
}

export default async function SablonlarPage({ params }: PageProps<'/[tenant]/mesajlar/sablonlar'>) {
  const { tenant: slug } = await params
  const context = await requireTenantContext(slug)
  if (!hasFeature(context, 'communication.auto_notifications')) notFound()
  if (!hasPermission(context, 'communication.announcement.manage')) notFound()

  const supabase = await createClient()
  const { data } = await supabase.from('message_templates')
    .select('event_code, subject, body, is_active')
    .eq('tenant_id', context.tenant.id).not('event_code', 'is', null)
  const sablonlar = new Map<string, Sablon>()
  for (const s of (data ?? []) as Sablon[]) if (s.event_code) sablonlar.set(s.event_code, s)

  const saat = moduleSetting<number>(context, 'communication', 'reminder_hours_before')
  const gun = moduleSetting<number>(context, 'communication', 'overdue_reminder_days')

  const zamanlama: Record<string, string> = {
    session_cancelled: 'Ders iptal edildiği anda gönderilir.',
    makeup_scheduled: 'Telafi dersi planlandığı anda gönderilir.',
    lesson_reminder: saat > 0 ? `Dersten ${saat} saat önce gönderilir.` : 'Ayarlarda kapalı (0 saat); hatırlatma gönderilmez.',
    package_low: 'Paketteki ders hakkı uyarı eşiğinin altına inince gönderilir.',
    installment_overdue: gun > 0 ? `Taksit vadesinden ${gun} gün sonra, ödenmemişse gönderilir.` : 'Ayarlarda kapalı (0 gün); hatırlatma gönderilmez.',
  }
  const aciklama: Record<string, string> = {
    session_cancelled: 'Velilere ders iptalini bildirir.',
    makeup_scheduled: 'İptal edilen dersin telafi saatini bildirir.',
    lesson_reminder: 'Yaklaşan dersi hatırlatır.',
    package_low: 'Ders paketinde az hak kaldığını bildirir.',
    installment_overdue: 'Vadesi geçmiş taksiti hatırlatır.',
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Bildirim şablonları</h1>
          <p className="text-sm text-muted-foreground">Otomatik bildirimlerin metinleri</p>
        </div>
        {hasPermission(context, 'communication.message.send') && (
          <ButtonLink href={`/${slug}/mesajlar`} variant="outline">Mesajlar</ButtonLink>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {Object.keys(OLAY_ETIKETLERI).map((kod) => {
          const kurum = sablonlar.get(kod)
          const varsayilan = VARSAYILANLAR[kod]
          const gosterilen = kurum ?? varsayilan
          return (
            <Card key={kod}>
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">{OLAY_ETIKETLERI[kod]}</CardTitle>
                    <CardDescription>{aciklama[kod]}</CardDescription>
                  </div>
                  {kurum ? (
                    <Badge variant="outline" className={kurum.is_active
                      ? 'text-emerald-600 dark:text-emerald-400 border-emerald-500/20 bg-emerald-500/10'
                      : 'text-muted-foreground'}>
                      {kurum.is_active ? 'Kurum şablonu' : 'Kurum şablonu (kapalı)'}
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-muted-foreground">Varsayılan metin</Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <p className="text-xs text-muted-foreground">{zamanlama[kod]}</p>
                {gosterilen.subject && <p className="text-sm font-medium">{gosterilen.subject}</p>}
                <p className="whitespace-pre-wrap rounded-md bg-muted/40 p-3 text-sm">{gosterilen.body}</p>
                {kurum && !kurum.is_active && (
                  <p className="text-xs text-muted-foreground">Kurum şablonu kapalı; yerleşik metin kullanılıyor.</p>
                )}
                <div className="flex items-center gap-2">
                  <SablonDialog
                    tenantSlug={slug}
                    eventCode={kod}
                    olayAdi={OLAY_ETIKETLERI[kod]}
                    subject={gosterilen.subject ?? ''}
                    body={gosterilen.body}
                    isActive={kurum?.is_active ?? true}
                  />
                  {kurum && <VarsayilanaDon tenantSlug={slug} eventCode={kod} />}
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Kullanılabilir yer tutucular</CardTitle></CardHeader>
        <CardContent>
          <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
            {YER_TUTUCULAR.map((y) => (
              <div key={y.anahtar} className="flex items-baseline gap-2 text-sm">
                <dt><code className="rounded bg-muted px-1.5 py-0.5 text-xs">{y.anahtar}</code></dt>
                <dd className="text-muted-foreground">{y.aciklama}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-xs text-muted-foreground">
            Olayda karşılığı olmayan yer tutucular mesajdan silinir.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
