import { notFound } from 'next/navigation'
import { Megaphone } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { ButtonLink } from '@/components/ui/button-link'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { hasPermission, requireTenantContext, term } from '@/lib/auth/tenant-context'
import { createClient } from '@/lib/supabase/server'
import { formatDateTime } from '@/lib/format'
import { hasFeature } from '@/lib/modules/features'
import { moduleSetting } from '@/lib/modules/settings'
import { cn } from '@/lib/utils'
import { KANAL_ETIKETLERI } from '../mesajlar/etiketler'
import { DuyuruDialog } from './duyuru-dialog'

type Kanal = 'sms' | 'email' | 'whatsapp'

type Duyuru = {
  id: string
  title: string
  body: string
  audience: string
  class_group_id: string | null
  channel: string
  recipient_count: number
  created_at: string
}

export default async function DuyurularPage({ params }: PageProps<'/[tenant]/duyurular'>) {
  const { tenant: slug } = await params
  const context = await requireTenantContext(slug)
  if (!hasFeature(context, 'communication.announcements')) notFound()
  if (!hasPermission(context, 'communication.announcement.manage')) notFound()

  const grupAdi = term(context, 'class_group', 'Grup')
  const supabase = await createClient()

  const [duyuruRes, grupRes] = await Promise.all([
    supabase.from('announcements')
      .select('id, title, body, audience, class_group_id, channel, recipient_count, created_at')
      .eq('tenant_id', context.tenant.id).order('created_at', { ascending: false }).limit(100),
    supabase.from('class_groups').select('id, name, group_type')
      .eq('tenant_id', context.tenant.id).is('deleted_at', null).eq('status', 'active').order('name'),
  ])
  const duyurular = (duyuruRes.data ?? []) as Duyuru[]
  const gruplar = (grupRes.data ?? []).map((g) => ({
    id: g.id,
    label: g.group_type === 'private' ? `${g.name} (Bireysel)` : g.name,
    name: g.name,
  }))

  // Duyuru başına mesaj durum sayıları
  const sayilar = new Map<string, { queued: number; sent: number; failed: number }>()
  if (duyurular.length > 0) {
    const { data: msgs } = await supabase.from('messages').select('announcement_id, status')
      .eq('tenant_id', context.tenant.id).in('announcement_id', duyurular.map((d) => d.id))
    for (const m of msgs ?? []) {
      if (!m.announcement_id) continue
      const c = sayilar.get(m.announcement_id) ?? { queued: 0, sent: 0, failed: 0 }
      if (m.status === 'queued') c.queued++
      else if (m.status === 'sent') c.sent++
      else if (m.status === 'failed') c.failed++
      sayilar.set(m.announcement_id, c)
    }
  }

  // Yalnız açık kanallar
  const kanallar = (['sms', 'email', 'whatsapp'] as Kanal[])
    .filter((k) => hasFeature(context, `communication.${k}`))
    .map((k) => ({ value: k, label: KANAL_ETIKETLERI[k] }))
  const varsayilan = moduleSetting<string>(context, 'communication', 'default_channel') as Kanal
  const varsayilanKanal = kanallar.find((k) => k.value === varsayilan)?.value ?? kanallar[0]?.value

  const grupAdlari = new Map(gruplar.map((g) => [g.id, g.name]))
  const hedefMetni = (d: Duyuru) =>
    d.audience === 'group'
      ? (d.class_group_id ? grupAdlari.get(d.class_group_id) : null) ?? grupAdi
      : d.audience === 'all_students' ? 'Öğrenciler' : 'Tüm veliler'

  const yeniDuyuru = varsayilanKanal ? (
    <DuyuruDialog
      tenantSlug={slug}
      gruplar={gruplar.map((g) => ({ id: g.id, label: g.label }))}
      kanallar={kanallar}
      varsayilanKanal={varsayilanKanal}
      grupAdi={grupAdi}
    />
  ) : null

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Duyurular</h1>
          <p className="text-sm text-muted-foreground">
            {duyurular.length > 0 ? `${duyurular.length} duyuru` : 'Henüz duyuru yok'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {hasPermission(context, 'communication.message.send') && (
            <ButtonLink href={`/${slug}/mesajlar`} variant="outline">Mesajlar</ButtonLink>
          )}
          {yeniDuyuru}
        </div>
      </div>

      {!varsayilanKanal && (
        <p className="rounded-lg border border-dashed bg-muted/20 p-4 text-sm text-muted-foreground">
          Duyuru göndermek için en az bir kanal (SMS, e-posta ya da WhatsApp) açık olmalı.
        </p>
      )}

      {duyurular.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-muted/20 py-16 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground ring-1 ring-border shadow-sm">
            <Megaphone className="size-6 text-muted-foreground" />
          </span>
          <p className="font-medium">Henüz duyuru yok</p>
          <p className="max-w-md text-sm text-muted-foreground">
            Velilere ya da bir gruba toplu duyuru gönderin; her alıcı için ayrı mesaj kuyruğa alınır.
          </p>
          {yeniDuyuru}
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border shadow-xs">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40">
                <TableHead>Duyuru</TableHead>
                <TableHead className="hidden sm:table-cell">Hedef</TableHead>
                <TableHead>Kanal</TableHead>
                <TableHead className="text-center">Alıcı</TableHead>
                <TableHead>Durum</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {duyurular.map((d) => {
                const c = sayilar.get(d.id) ?? { queued: 0, sent: 0, failed: 0 }
                return (
                  <TableRow key={d.id}>
                    <TableCell className="max-w-sm">
                      <div className="font-medium">{d.title}</div>
                      <div className="line-clamp-2 text-xs text-muted-foreground" title={d.body}>{d.body}</div>
                      <div className="text-xs text-muted-foreground">{formatDateTime(d.created_at)}</div>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell text-sm">{hedefMetni(d)}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{KANAL_ETIKETLERI[d.channel] ?? d.channel}</Badge>
                    </TableCell>
                    <TableCell className="text-center tabular-nums">{d.recipient_count}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        <Badge variant="outline" className={cn('tabular-nums', c.queued > 0 ? 'text-amber-600 dark:text-amber-400 border-amber-500/20 bg-amber-500/10' : 'text-muted-foreground')}>
                          {c.queued} kuyrukta
                        </Badge>
                        <Badge variant="outline" className={cn('tabular-nums', c.sent > 0 ? 'text-emerald-600 dark:text-emerald-400 border-emerald-500/20 bg-emerald-500/10' : 'text-muted-foreground')}>
                          {c.sent} gönderildi
                        </Badge>
                        {c.failed > 0 && (
                          <Badge variant="outline" className="tabular-nums text-rose-600 dark:text-rose-400 border-rose-500/20 bg-rose-500/10">
                            {c.failed} başarısız
                          </Badge>
                        )}
                      </div>
                    </TableCell>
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
