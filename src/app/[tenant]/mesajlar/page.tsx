import { notFound } from 'next/navigation'
import { Inbox, MessageCircle, Search } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { ButtonLink } from '@/components/ui/button-link'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { hasPermission, requireTenantContext } from '@/lib/auth/tenant-context'
import { createClient } from '@/lib/supabase/server'
import { formatDateTime, formatPhone } from '@/lib/format'
import { hasFeature } from '@/lib/modules/features'
import { cn } from '@/lib/utils'
import { DURUM_ETIKETLERI, KANAL_ETIKETLERI, OLAY_ETIKETLERI } from './etiketler'
import { KuyrukIsleButonu, MesajEylemleri } from './mesaj-aksiyonlar'

type Mesaj = {
  id: string
  channel: string
  event_code: string | null
  announcement_id: string | null
  recipient_name: string | null
  recipient_phone: string | null
  recipient_email: string | null
  body: string
  status: string
  send_after: string
  sent_at: string | null
  created_at: string
  last_error: string | null
}

const DURUMLAR = ['tum', 'queued', 'sent', 'failed', 'cancelled'] as const
const KANALLAR = ['tum', 'sms', 'email', 'whatsapp'] as const

const DURUM_RENK: Record<string, string> = {
  queued: 'text-amber-600 dark:text-amber-400 border-amber-500/20 bg-amber-500/10',
  sent: 'text-emerald-600 dark:text-emerald-400 border-emerald-500/20 bg-emerald-500/10',
  failed: 'text-rose-600 dark:text-rose-400 border-rose-500/20 bg-rose-500/10',
  cancelled: 'text-muted-foreground',
}

function tekDeger(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v) ?? ''
}

export default async function MesajlarPage({
  params,
  searchParams,
}: PageProps<'/[tenant]/mesajlar'>) {
  const { tenant: slug } = await params
  const sp = await searchParams
  const context = await requireTenantContext(slug)
  if (!hasPermission(context, 'communication.message.send')) notFound()

  const durumParam = tekDeger(sp.durum)
  const kanalParam = tekDeger(sp.kanal)
  const durum = (DURUMLAR as readonly string[]).includes(durumParam) ? durumParam : 'tum'
  const kanal = (KANALLAR as readonly string[]).includes(kanalParam) ? kanalParam : 'tum'
  // PostgREST filtre sözdizimini bozabilecek karakterleri at
  const q = tekDeger(sp.q).replace(/[%_,()*\\]/g, ' ').trim().slice(0, 80)

  const supabase = await createClient()
  let sorgu = supabase.from('messages')
    .select('id, channel, event_code, announcement_id, recipient_name, recipient_phone, recipient_email, body, status, send_after, sent_at, created_at, last_error')
    .eq('tenant_id', context.tenant.id)
    .order('created_at', { ascending: false })
    .limit(200)
  if (durum !== 'tum') sorgu = sorgu.eq('status', durum)
  if (kanal !== 'tum') sorgu = sorgu.eq('channel', kanal)
  if (q) sorgu = sorgu.ilike('recipient_name', `%${q}%`)

  const [mesajRes, bekleyenRes] = await Promise.all([
    sorgu,
    supabase.from('messages').select('id', { count: 'exact', head: true })
      .eq('tenant_id', context.tenant.id).eq('status', 'queued').eq('channel', 'whatsapp'),
  ])
  const mesajlar = (mesajRes.data ?? []) as Mesaj[]
  const bekleyenWa = bekleyenRes.count ?? 0
  const simdi = new Date()

  const href = (d: string, k: string) => {
    const p = new URLSearchParams()
    if (d !== 'tum') p.set('durum', d)
    if (k !== 'tum') p.set('kanal', k)
    if (q) p.set('q', q)
    const s = p.toString()
    return `/${slug}/mesajlar${s ? `?${s}` : ''}`
  }

  const canTemplates = hasFeature(context, 'communication.auto_notifications')
    && hasPermission(context, 'communication.announcement.manage')
  const canAnnounce = hasFeature(context, 'communication.announcements')
    && hasPermission(context, 'communication.announcement.manage')

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Mesajlar</h1>
          <p className="text-sm text-muted-foreground">
            Giden kutusu · son 200 mesaj{mesajlar.length > 0 ? ` içinden ${mesajlar.length} kayıt` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canTemplates && <ButtonLink href={`/${slug}/mesajlar/sablonlar`} variant="outline">Şablonlar</ButtonLink>}
          {canAnnounce && <ButtonLink href={`/${slug}/duyurular`} variant="outline">Duyurular</ButtonLink>}
          <KuyrukIsleButonu tenantSlug={slug} />
        </div>
      </div>

      <div className="flex flex-col gap-2 rounded-lg border bg-muted/20 p-3 text-sm text-muted-foreground">
        <p>
          SMS ve e-posta mesajları sağlayıcı üzerinden gönderilir; &ldquo;Kuyruğu şimdi işle&rdquo; sırası gelmiş mesajları hemen gönderir.
          WhatsApp mesajları sağlayıcıyla gitmez: &ldquo;WhatsApp&apos;ta aç&rdquo; ile elle gönderip &ldquo;Gönderildi&rdquo; olarak işaretleyin.
        </p>
        {bekleyenWa > 0 && (
          <p className="flex items-center gap-2 font-medium text-amber-700 dark:text-amber-400">
            <MessageCircle className="size-4" />
            Elle gönderilmeyi bekleyen {bekleyenWa} WhatsApp mesajı var.
          </p>
        )}
      </div>

      {/* Filtreler */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-1.5">
          {DURUMLAR.map((d) => (
            <ButtonLink key={d} href={href(d, kanal)} size="sm" variant={durum === d ? 'default' : 'outline'}>
              {d === 'tum' ? 'Tümü' : DURUM_ETIKETLERI[d]}
            </ButtonLink>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap gap-1.5">
            {KANALLAR.map((k) => (
              <ButtonLink key={k} href={href(durum, k)} size="sm" variant={kanal === k ? 'secondary' : 'ghost'}>
                {k === 'tum' ? 'Tüm kanallar' : KANAL_ETIKETLERI[k]}
              </ButtonLink>
            ))}
          </div>
          <form method="get" className="flex items-center gap-2">
            {durum !== 'tum' && <input type="hidden" name="durum" value={durum} />}
            {kanal !== 'tum' && <input type="hidden" name="kanal" value={kanal} />}
            <Input name="q" defaultValue={q} placeholder="Alıcı adı ara…" className="h-8 w-48" />
            <Button type="submit" size="sm" variant="outline"><Search className="size-4" />Ara</Button>
          </form>
        </div>
      </div>

      {mesajlar.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-muted/20 py-16 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground ring-1 ring-border shadow-sm">
            <Inbox className="size-6 text-muted-foreground" />
          </span>
          <p className="font-medium">Mesaj yok</p>
          <p className="max-w-md text-sm text-muted-foreground">
            {durum !== 'tum' || kanal !== 'tum' || q
              ? 'Bu filtrelere uyan mesaj bulunamadı.'
              : 'Duyurular ve otomatik bildirimler burada listelenir.'}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border shadow-xs">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40">
                <TableHead>Alıcı</TableHead>
                <TableHead className="hidden md:table-cell">Tür</TableHead>
                <TableHead>Mesaj</TableHead>
                <TableHead>Kanal</TableHead>
                <TableHead>Durum</TableHead>
                <TableHead className="text-right">İşlem</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {mesajlar.map((m) => {
                const planli = m.status === 'queued' && new Date(m.send_after) > simdi
                const iletisim = m.channel === 'email'
                  ? m.recipient_email
                  : m.recipient_phone ? formatPhone(m.recipient_phone) : m.recipient_email
                return (
                  <TableRow key={m.id}>
                    <TableCell>
                      <div className="font-medium">{m.recipient_name || '—'}</div>
                      <div className="text-xs text-muted-foreground">{iletisim || '—'}</div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <Badge variant="outline">
                        {m.event_code ? (OLAY_ETIKETLERI[m.event_code] ?? m.event_code) : m.announcement_id ? 'Duyuru' : 'Mesaj'}
                      </Badge>
                    </TableCell>
                    <TableCell className="max-w-xs">
                      <div className="line-clamp-2 text-sm" title={m.body}>{m.body}</div>
                      <div className="text-xs text-muted-foreground">
                        {planli
                          ? `planlandı: ${formatDateTime(m.send_after)}`
                          : m.status === 'sent' && m.sent_at ? formatDateTime(m.sent_at) : formatDateTime(m.created_at)}
                      </div>
                    </TableCell>
                    <TableCell><Badge variant="outline">{KANAL_ETIKETLERI[m.channel] ?? m.channel}</Badge></TableCell>
                    <TableCell>
                      <Badge variant="outline" className={cn(DURUM_RENK[m.status])} title={m.last_error ?? undefined}>
                        {DURUM_ETIKETLERI[m.status] ?? m.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <MesajEylemleri
                        tenantSlug={slug}
                        mesajId={m.id}
                        status={m.status}
                        channel={m.channel}
                        phone={m.recipient_phone}
                        body={m.body}
                      />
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
