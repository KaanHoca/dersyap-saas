'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { CheckCheck, MessageCircle, X } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { whatsappNumarasi } from './etiketler'
import { mesajGonderildi, mesajIptal, type MesajSonuc } from './actions'

/** Bir mesaj satırının eylemleri. */
export function MesajEylemleri({ tenantSlug, mesajId, status, phone, body }: {
  tenantSlug: string
  mesajId: string
  status: string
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

  const numara = whatsappNumarasi(phone)
  const waLink = numara ? `https://wa.me/${numara}?text=${encodeURIComponent(body)}` : null

  return (
    <div className="flex items-center justify-end gap-1.5">
      {status === 'queued' && (
        <>
          {waLink ? (
            <a
              href={waLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-7 items-center gap-1 rounded-lg bg-background px-2.5 text-[0.8rem] font-medium hover:bg-muted shadow-xs"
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
    </div>
  )
}
