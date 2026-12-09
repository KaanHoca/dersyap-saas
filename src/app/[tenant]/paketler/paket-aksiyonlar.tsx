'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { AlertCircle, Ban, History, Loader2, PackageMinus, Power } from 'lucide-react'

import { hakDuzelt, paketHareketleri, paketIptal, sablonDurumDegistir, type Hareket } from './actions'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { formatDate, formatDateTime } from '@/lib/format'

const NEDEN: Record<string, string> = {
  attended: 'Derse geldi',
  no_show: 'Gelmedi',
  late_cancel: 'Geç iptal',
  manual: 'Elle düzeltme',
}

/** Elle hak düzeltmesi: hak düş ya da iade et, gerekçe zorunlu. */
export function HakDuzeltDialog({ tenantSlug, packageId, packageName }: {
  tenantSlug: string
  packageId: string
  packageName: string
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [yon, setYon] = useState<'dus' | 'ekle'>('ekle')
  const [adet, setAdet] = useState('1')
  const [not, setNot] = useState('')
  const [error, setError] = useState('')

  function kaydet() {
    const n = Number(adet)
    if (!Number.isInteger(n) || n < 1) { setError('Adet 1 veya üzeri bir tam sayı olmalı.'); return }
    if (!not.trim()) { setError('Gerekçe zorunlu.'); return }
    startTransition(async () => {
      const r = await hakDuzelt(tenantSlug, packageId, yon === 'dus' ? n : -n, not)
      if (r.error) setError(r.error)
      else { setOpen(false); toast.success('Hak düzeltildi.'); router.refresh() }
    })
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) { setYon('ekle'); setAdet('1'); setNot(''); setError('') } }}>
      <DialogTrigger render={<Button variant="ghost" size="icon-sm" aria-label="Hak düzelt" title="Hak düzelt" />}>
        <PackageMinus className="size-4" />
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>Hak düzelt · {packageName}</DialogTitle></DialogHeader>
        <div className="flex flex-col gap-4">
          {error && <Alert variant="destructive"><AlertCircle /><AlertDescription>{error}</AlertDescription></Alert>}
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label>İşlem</Label>
              <Select
                items={{ ekle: 'Hak ekle / iade', dus: 'Hak düş' }}
                value={yon}
                onValueChange={(v) => setYon(v === 'dus' ? 'dus' : 'ekle')}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ekle">Hak ekle / iade</SelectItem>
                  <SelectItem value="dus">Hak düş</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="hd-adet">Adet *</Label>
              <Input id="hd-adet" type="number" min={1} max={500} value={adet} onChange={(e) => setAdet(e.target.value)} />
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="hd-not">Gerekçe *</Label>
            <Textarea id="hd-not" rows={2} value={not} onChange={(e) => setNot(e.target.value)} placeholder="Örn. Öğretmen kaynaklı iptal, ders telafi edilmedi." />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Vazgeç</Button>
            <Button onClick={kaydet} disabled={isPending}>
              {isPending && <Loader2 className="size-4 animate-spin" />}Kaydet
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}

/** Paketin hak defteri. */
export function HareketlerDialog({ tenantSlug, packageId, packageName }: {
  tenantSlug: string
  packageId: string
  packageName: string
}) {
  const [open, setOpen] = useState(false)
  const [yukleniyor, setYukleniyor] = useState(false)
  const [hareketler, setHareketler] = useState<Hareket[]>([])
  const [error, setError] = useState('')

  function yukle() {
    setYukleniyor(true); setError('')
    paketHareketleri(tenantSlug, packageId).then((r) => {
      setHareketler(r.hareketler)
      setError(r.error ?? '')
      setYukleniyor(false)
    })
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) yukle() }}>
      <DialogTrigger render={<Button variant="ghost" size="icon-sm" aria-label="Hareketler" title="Hareketler" />}>
        <History className="size-4" />
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader><DialogTitle>Hareketler · {packageName}</DialogTitle></DialogHeader>
        {error && <Alert variant="destructive"><AlertCircle /><AlertDescription>{error}</AlertDescription></Alert>}
        {yukleniyor ? (
          <div className="flex justify-center py-8"><Loader2 className="size-5 animate-spin text-muted-foreground" /></div>
        ) : hareketler.length === 0 && !error ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Henüz hareket yok.</p>
        ) : (
          <div className="flex max-h-96 flex-col divide-y overflow-y-auto">
            {hareketler.map((h) => (
              <div key={h.id} className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <div className="text-sm font-medium">{NEDEN[h.reason] ?? h.reason}</div>
                  <div className="text-xs text-muted-foreground">
                    {h.session_starts_at ? `Ders: ${formatDateTime(h.session_starts_at)}` : formatDate(h.created_at)}
                    {h.note && ` · ${h.note}`}
                  </div>
                </div>
                <span className={`shrink-0 text-sm font-medium tabular-nums ${h.quantity < 0 ? 'text-emerald-600 dark:text-emerald-400' : ''}`}>
                  {h.quantity > 0 ? `−${h.quantity}` : `+${-h.quantity}`}
                </span>
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

export function PaketIptal({ tenantSlug, packageId }: { tenantSlug: string; packageId: string }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  function iptal() {
    if (!window.confirm('Paket iptal edilsin mi? İptal edilen paketten bundan sonra hak düşülmez.')) return
    startTransition(async () => {
      const r = await paketIptal(tenantSlug, packageId)
      if (r.error) toast.error(r.error)
      else { toast.success('Paket iptal edildi.'); router.refresh() }
    })
  }
  return (
    <Button size="icon-sm" variant="ghost" className="text-muted-foreground hover:text-destructive"
      onClick={iptal} disabled={isPending} aria-label="İptal et" title="İptal et"><Ban className="size-4" /></Button>
  )
}

export function SablonDurum({ tenantSlug, sablonId, aktif }: { tenantSlug: string; sablonId: string; aktif: boolean }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  function degistir() {
    startTransition(async () => {
      const r = await sablonDurumDegistir(tenantSlug, sablonId, !aktif)
      if (r.error) toast.error(r.error)
      else { toast.success(aktif ? 'Şablon pasifleştirildi.' : 'Şablon aktifleştirildi.'); router.refresh() }
    })
  }
  const metin = aktif ? 'Pasifleştir' : 'Aktifleştir'
  return (
    <Button size="icon-sm" variant="ghost" className="text-muted-foreground"
      onClick={degistir} disabled={isPending} aria-label={metin} title={metin}><Power className="size-4" /></Button>
  )
}
