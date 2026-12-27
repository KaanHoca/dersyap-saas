'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { AlertTriangle, Loader2, Trash2 } from 'lucide-react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { hesabiSil, profilGuncelle, sifreDegistir } from './actions'

export function ProfilFormu({
  tenantSlug,
  email,
  ilk,
}: {
  tenantSlug: string
  email: string
  ilk: { firstName: string; lastName: string; phone: string }
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [f, setF] = useState(ilk)
  const degisti = f.firstName !== ilk.firstName || f.lastName !== ilk.lastName || f.phone !== ilk.phone

  return (
    <Card>
      <CardHeader>
        <CardTitle>Kişisel bilgiler</CardTitle>
        <CardDescription>Adınız panelde ve kurumdaki diğer kullanıcılara görünür.</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault()
            startTransition(async () => {
              const r = await profilGuncelle(tenantSlug, f)
              if (r.error) { toast.error(r.error); return }
              toast.success('Bilgileriniz kaydedildi.')
              router.refresh()
            })
          }}
        >
          <div className="grid gap-2">
            <Label htmlFor="hp-ad">Ad</Label>
            <Input id="hp-ad" autoComplete="given-name" value={f.firstName} onChange={(e) => setF({ ...f, firstName: e.target.value })} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="hp-soyad">Soyad</Label>
            <Input id="hp-soyad" autoComplete="family-name" value={f.lastName} onChange={(e) => setF({ ...f, lastName: e.target.value })} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="hp-tel">Telefon <span className="font-normal text-muted-foreground">(isteğe bağlı)</span></Label>
            <Input id="hp-tel" type="tel" autoComplete="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="hp-eposta">E-posta</Label>
            <Input id="hp-eposta" value={email} disabled readOnly />
            <p className="text-xs text-muted-foreground">Giriş adresiniz; buradan değiştirilemez.</p>
          </div>
          <Button type="submit" className="sm:col-span-2 sm:justify-self-end" disabled={isPending || !degisti}>
            {isPending && <Loader2 className="size-4 animate-spin" />}Kaydet
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}

export function SifreFormu({ tenantSlug }: { tenantSlug: string }) {
  const [isPending, startTransition] = useTransition()
  const bos = { mevcut: '', yeni: '', tekrar: '' }
  const [f, setF] = useState(bos)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Şifre</CardTitle>
        <CardDescription>En az 8 karakter; en az bir harf ve bir rakam.</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="grid gap-4 sm:grid-cols-3"
          onSubmit={(e) => {
            e.preventDefault()
            startTransition(async () => {
              const r = await sifreDegistir(tenantSlug, f)
              if (r.error) { toast.error(r.error); return }
              toast.success('Şifreniz değiştirildi.')
              setF(bos)
            })
          }}
        >
          <div className="grid gap-2">
            <Label htmlFor="hs-mevcut">Mevcut şifre</Label>
            <Input id="hs-mevcut" type="password" autoComplete="current-password" value={f.mevcut} onChange={(e) => setF({ ...f, mevcut: e.target.value })} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="hs-yeni">Yeni şifre</Label>
            <Input id="hs-yeni" type="password" autoComplete="new-password" value={f.yeni} onChange={(e) => setF({ ...f, yeni: e.target.value })} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="hs-tekrar">Yeni şifre (tekrar)</Label>
            <Input id="hs-tekrar" type="password" autoComplete="new-password" value={f.tekrar} onChange={(e) => setF({ ...f, tekrar: e.target.value })} />
          </div>
          <Button type="submit" variant="outline" className="sm:col-span-3 sm:justify-self-end" disabled={isPending || !f.mevcut || !f.yeni || !f.tekrar}>
            {isPending && <Loader2 className="size-4 animate-spin" />}Şifreyi değiştir
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}

type SilinecekKurum = { id: string; ad: string; ogrenci: number; uye: number }

export function HesapSilme({
  tenantSlug,
  email,
  kurumlar,
  platformYoneticisi,
  onizlemeHatasi,
}: {
  tenantSlug: string
  email: string
  kurumlar: SilinecekKurum[]
  platformYoneticisi: boolean
  onizlemeHatasi: boolean
}) {
  const [open, setOpen] = useState(false)
  const [onay, setOnay] = useState('')
  const [sifre, setSifre] = useState('')
  const [hata, setHata] = useState('')
  const [isPending, startTransition] = useTransition()
  const eslesti = onay.trim().toLowerCase() === email.toLowerCase() && email !== ''

  return (
    <Card className="ring-1 ring-destructive/30">
      <CardHeader>
        <CardTitle className="text-destructive">Hesabı sil</CardTitle>
        <CardDescription>
          Hesabınız ve giriş bilgileriniz kalıcı olarak silinir; bu işlem geri alınamaz.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {kurumlar.length > 0 ? (
          <Alert variant="destructive">
            <AlertTriangle />
            <AlertDescription>
              <p>Tek sahibi olduğunuz şu kurumlar da tüm verisiyle (öğrenciler, veliler, dersler, ödemeler) silinir:</p>
              <ul className="mt-2 list-disc pl-5">
                {kurumlar.map((k) => (
                  <li key={k.id}>
                    <span className="font-medium">{k.ad}</span>: {k.ogrenci} öğrenci, {k.uye} kullanıcı
                  </li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        ) : (
          !onizlemeHatasi && (
            <p className="text-sm text-muted-foreground">
              Tek sahibi olduğunuz kurum yok; çalıştığınız kurumlardaki kayıtlar kurumda kalır, yalnız üyeliğiniz kalkar.
            </p>
          )
        )}

        {platformYoneticisi ? (
          <p className="text-sm text-muted-foreground">Platform yöneticisi hesabı buradan silinemez.</p>
        ) : onizlemeHatasi ? (
          <p className="text-sm text-muted-foreground">Silinecek kayıtlar şu an alınamadı; sayfayı yenileyip yeniden deneyin.</p>
        ) : (
          <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) { setOnay(''); setSifre(''); setHata('') } }}>
            <DialogTrigger render={<Button variant="destructive" className="self-start" />}>
              <Trash2 className="size-4" />Hesabımı sil
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Hesabınız kalıcı olarak silinsin mi?</DialogTitle>
                <DialogDescription>
                  {kurumlar.length > 0
                    ? `${kurumlar.map((k) => k.ad).join(', ')} da tüm verisiyle silinecek. Bu işlem geri alınamaz.`
                    : 'Bu işlem geri alınamaz.'}
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-2">
                <Label htmlFor="hsil-eposta">Onaylamak için e-posta adresinizi yazın: <span className="font-medium">{email}</span></Label>
                <Input id="hsil-eposta" type="email" autoComplete="off" value={onay} onChange={(e) => { setOnay(e.target.value); setHata('') }} />
                <Label htmlFor="hsil-sifre" className="mt-2">Şifreniz</Label>
                <Input id="hsil-sifre" type="password" autoComplete="current-password" value={sifre} onChange={(e) => { setSifre(e.target.value); setHata('') }} />
                {hata && <p className="text-sm text-destructive">{hata}</p>}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)} disabled={isPending}>Vazgeç</Button>
                <Button
                  variant="destructive"
                  disabled={isPending || !eslesti || !sifre}
                  onClick={() =>
                    startTransition(async () => {
                      const r = await hesabiSil(tenantSlug, { email: onay, sifre })
                      if (r?.error) setHata(r.error)
                    })
                  }
                >
                  {isPending && <Loader2 className="size-4 animate-spin" />}Kalıcı olarak sil
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </CardContent>
    </Card>
  )
}
