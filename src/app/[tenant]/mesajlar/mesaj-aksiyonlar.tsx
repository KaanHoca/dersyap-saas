'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { CheckCheck, Loader2, MessageCircle, Play, RotateCcw, X } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { whatsappNumarasi } from './etiketler'
import { kuyruguSimdiIsle, mesajGonderildi, mesajIptal, mesajYenidenDene, type MesajSonuc } from './actions'

/** Üstteki "Kuyruğu şimdi işle" düğmesi (SMS ve e-posta). */
export function KuyrukIsleButonu({ tenantSlug }: { tenantSlug: string }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  function isle() {
    startTransition(async () => {
      const r = await kuyruguSimdiIsle(tenantSlug)
      if (r.error) {
        toast.error(r.error)
      } else {
        const toplam = (r.sent ?? 0) + (r.failed ?? 0) + (r.skipped ?? 0)
        if (toplam === 0) toast.info('İşlenecek mesaj yok.')
        else toast.success(`${r.sent ?? 0} gönderildi, ${r.failed ?? 0} başarısız, ${r.skipped ?? 0} atlandı.`)
      }
      router.refresh()
    })
  }
  return (
    <Button variant="outline" onClick={isle} disabled={isPending}>
      {isPending ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
      Kuyruğu şimdi işle
    </Button>
  )
}

/** Bir mesaj satırının eylemleri. */
export function MesajEylemleri({ tenantSlug, mesajId, status, channel, phone, body }: {
  tenantSlug: string
  mesajId: string
  status: string
  channel: string
  phone: string | null
  body: string
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  function calistir(fn: () => Promise<MesajSonuc>, basari: string) {
    startTransition(async () => {
      const r = await fn()
      if (r.error) toast.error(r.error)
      else toast.success(basari)
      router.refresh()
    })
  }

  const numara = channel === 'whatsapp' ? whatsappNumarasi(phone) : null
  const waLink = numara ? `https://wa.me/${numara}?text=${encodeURIComponent(body)}` : null

  return (
    <div className="flex items-center justify-end gap-1.5">
      {status === 'queued' && channel === 'whatsapp' && (
        <>
          {waLink ? (
            <a
              href={waLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-7 items-center gap-1 rounded-lg border bg-background px-2.5 text-[0.8rem] font-medium hover:bg-muted"
            >
              <MessageCircle className="size-4" />WhatsApp&apos;ta aç
            </a>
          ) : (
            <span className="text-xs text-muted-foreground">Telefon yok</span>
          )}
          <Button size="sm" variant="outline" disabled={isPending}
            onClick={() => calistir(() => mesajGonderildi(tenantSlug, mesajId), 'Gönderildi olarak işaretlendi.')}>
            <CheckCheck className="size-4" />Gönderildi
          </Button>
        </>
      )}
      {status === 'queued' && (
        <Button size="sm" variant="ghost" className="text-muted-foreground hover:text-destructive" disabled={isPending}
          onClick={() => calistir(() => mesajIptal(tenantSlug, mesajId), 'Mesaj iptal edildi.')}>
          <X className="size-4" />İptal
        </Button>
      )}
      {(status === 'failed' || status === 'cancelled') && (
        <Button size="sm" variant="outline" disabled={isPending}
          onClick={() => calistir(() => mesajYenidenDene(tenantSlug, mesajId), 'Mesaj yeniden kuyruğa alındı.')}>
          <RotateCcw className="size-4" />Yeniden dene
        </Button>
      )}
    </div>
  )
}
