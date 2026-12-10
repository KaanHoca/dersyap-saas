'use client'

import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { AlertCircle, Copy, KeyRound, Loader2, MessageCircle } from 'lucide-react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { formatDate } from '@/lib/format'
import { whatsappNumarasi } from '../mesajlar/etiketler'
import { davetIptal, davetOlustur } from './hesap-actions'

export function HesapDialog({
  tenantSlug,
  kurumAdi,
  personel,
  bekleyen,
  roller,
  varsayilanRol,
}: {
  tenantSlug: string
  kurumAdi: string
  personel: { id: string; ad: string; email: string | null; telefon: string | null }
  /** Bekleyen davet (bağlantının kendisi güvenlik gereği yeniden gösterilemez). */
  bekleyen: { email: string; sonGun: string } | null
  roller: { code: string; name: string }[]
  varsayilanRol: string
}) {
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [hata, setHata] = useState('')
  const [email, setEmail] = useState(bekleyen?.email ?? personel.email ?? '')
  const [rol, setRol] = useState(varsayilanRol)
  const [link, setLink] = useState('')

  const ad = personel.ad.split(' ')[0] ?? personel.ad
  const mesaj = `Merhaba ${ad}, ${kurumAdi} ders çizelgenizi görmek için hesabınızı bu bağlantıdan oluşturun (${email} adresiyle): ${link}`
  const numara = whatsappNumarasi(personel.telefon)
  const waHref = `https://wa.me/${numara ?? ''}?text=${encodeURIComponent(mesaj)}`

  function olustur() {
    setHata('')
    startTransition(async () => {
      const r = await davetOlustur(tenantSlug, personel.id, { email, rol })
      if (r.error) { setHata(r.error); return }
      setLink(r.link ?? '')
    })
  }

  function iptal() {
    startTransition(async () => {
      const r = await davetIptal(tenantSlug, personel.id)
      if (r.error) { setHata(r.error); return }
      toast.success('Davet iptal edildi.')
      setOpen(false)
    })
  }

  async function kopyala() {
    try {
      await navigator.clipboard.writeText(link)
      toast.success('Bağlantı kopyalandı.')
    } catch {
      toast.error('Kopyalanamadı; bağlantıyı seçip elle kopyalayın.')
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) { setHata(''); setLink('') } }}>
      <DialogTrigger render={<Button variant="outline" size="sm" />}>
        <KeyRound className="size-4" />
        {bekleyen ? 'Davet bekliyor' : 'Hesap aç'}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{personel.ad} için hesap</DialogTitle>
          <DialogDescription>
            Davet bağlantısını WhatsApp&apos;tan gönderin. Bağlantıyı açıp bu e-postayla hesap oluşturduğunda kendi
            haftalık çizelgesini görür. Bağlantı 7 gün geçerlidir.
          </DialogDescription>
        </DialogHeader>

        {hata && <Alert variant="destructive"><AlertCircle /><AlertDescription>{hata}</AlertDescription></Alert>}

        {link ? (
          <div className="flex flex-col gap-3">
            <div className="grid gap-2">
              <Label htmlFor="davet-link">Davet bağlantısı</Label>
              <div className="flex gap-2">
                <Input id="davet-link" readOnly value={link} onFocus={(e) => e.currentTarget.select()} />
                <Button type="button" variant="outline" size="icon" onClick={kopyala} aria-label="Kopyala">
                  <Copy className="size-4" />
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Bu bağlantı güvenlik gereği yalnız şimdi gösterilir. Kaybolursa yeni bağlantı oluşturun.
              </p>
            </div>
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center justify-center gap-2 rounded-md bg-emerald-600 px-4 text-sm font-medium text-white transition-colors hover:bg-emerald-700"
            >
              <MessageCircle className="size-4" />
              WhatsApp ile gönder{numara ? '' : ' (kişiyi seçin)'}
            </a>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {bekleyen && (
              <p className="rounded-lg border bg-muted/40 p-3 text-sm text-muted-foreground">
                <span className="font-medium text-foreground">{bekleyen.email}</span> adresine yapılmış bir davet
                {' '}{formatDate(bekleyen.sonGun)} tarihine kadar bekliyor. Yeni bağlantı oluşturursanız eskisi geçersiz olur.
              </p>
            )}
            <div className="grid gap-2">
              <Label htmlFor="davet-email">E-posta *</Label>
              <Input id="davet-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ornek@eposta.com" />
            </div>
            {roller.length > 1 && (
              <div className="grid gap-2">
                <Label>Yetki</Label>
                <Select items={Object.fromEntries(roller.map((r) => [r.code, r.name]))} value={rol} onValueChange={(v) => setRol(v ?? varsayilanRol)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {roller.map((r) => <SelectItem key={r.code} value={r.code}>{r.name}</SelectItem>)}
                  </SelectContent>
                </Select>
                {rol === 'teacher' && (
                  <p className="text-xs text-muted-foreground">Öğretmen yalnız kendi çizelgesini ve öğrencilerini görür, yoklama alır.</p>
                )}
              </div>
            )}
          </div>
        )}

        <DialogFooter>
          {link ? (
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Tamam</Button>
          ) : (
            <>
              {bekleyen && (
                <Button type="button" variant="ghost" onClick={iptal} disabled={isPending} className="mr-auto text-destructive">
                  Daveti iptal et
                </Button>
              )}
              <Button type="button" onClick={olustur} disabled={isPending || !email.trim()}>
                {isPending && <Loader2 className="size-4 animate-spin" />}
                {bekleyen ? 'Yeni bağlantı oluştur' : 'Davet bağlantısı oluştur'}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
