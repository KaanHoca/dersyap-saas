'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { AlertCircle, Loader2, Plus, Trash2 } from 'lucide-react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { resmiTatilAyarla, tatilEkle, tatilSil } from './actions'

export function TatilDialog({ tenantSlug }: { tenantSlug: string }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')
  const [name, setName] = useState('')
  const [from, setFrom] = useState('')
  const [until, setUntil] = useState('')
  const [recurring, setRecurring] = useState(false)

  function kaydet() {
    setError('')
    startTransition(async () => {
      const r = await tatilEkle(tenantSlug, { name, from, until, recurring })
      if (r.error) { setError(r.error); return }
      toast.success('Tatil eklendi. Yeni üretilen derslerde bu günler atlanır.')
      setOpen(false); setName(''); setFrom(''); setUntil(''); setRecurring(false)
      router.refresh()
    })
  }

  return (
    <Dialog open={open} onOpenChange={(n) => { setOpen(n); setError('') }}>
      <DialogTrigger render={<Button />}><Plus className="size-4" />Tatil ekle</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>Kurum tatili</DialogTitle></DialogHeader>
        <div className="flex flex-col gap-4">
          {error && <Alert variant="destructive"><AlertCircle /><AlertDescription>{error}</AlertDescription></Alert>}
          <div className="grid gap-2">
            <Label htmlFor="tt-name">Ad *</Label>
            <Input id="tt-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Kurban Bayramı, yarıyıl tatili…" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2"><Label htmlFor="tt-from">Başlangıç *</Label><Input id="tt-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
            <div className="grid gap-2"><Label htmlFor="tt-until">Bitiş</Label><Input id="tt-until" type="date" value={until} min={from} onChange={(e) => setUntil(e.target.value)} /></div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <Switch checked={recurring} onCheckedChange={setRecurring} disabled={Boolean(until && until !== from)} />
            Her yıl aynı gün (tek günlük tatillerde)
          </label>
          <p className="text-xs text-muted-foreground">
            Tatil, ders üretiminde atlanır. Zaten üretilmiş dersleri iptal etmek için takvimden ilgili dersleri iptal edin.
          </p>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>Vazgeç</Button>
            <Button onClick={kaydet} disabled={isPending || !name || !from}>
              {isPending && <Loader2 className="size-4 animate-spin" />}Ekle
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export function TatilSil({ tenantSlug, id }: { tenantSlug: string; id: string }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  return (
    <Button
      size="icon-sm" variant="ghost" className="text-muted-foreground hover:text-destructive" aria-label="Sil" disabled={isPending}
      onClick={() => {
        if (!window.confirm('Tatil silinsin mi?')) return
        startTransition(async () => {
          const r = await tatilSil(tenantSlug, id)
          if (r.error) toast.error(r.error)
          else { toast.success('Tatil silindi.'); router.refresh() }
        })
      }}
    >
      <Trash2 className="size-4" />
    </Button>
  )
}

/** Resmî tatil satırındaki anahtar: açık = kurum o gün kapalı (ders yok). */
export function ResmiTatilAnahtari({
  tenantSlug,
  id,
  ad,
  kapali,
}: {
  tenantSlug: string
  id: string
  ad: string
  kapali: boolean
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [deger, setDeger] = useState(kapali)
  return (
    <Switch
      checked={deger}
      disabled={isPending}
      aria-label={`${ad}: kurum kapalı`}
      onCheckedChange={(v) => {
        setDeger(v)
        startTransition(async () => {
          const r = await resmiTatilAyarla(tenantSlug, id, v)
          if (r.error) { toast.error(r.error); setDeger(!v); return }
          toast.success(v ? `${ad}: kurum kapalı, ders üretilmez.` : `${ad}: kurum açık, dersler normal üretilir.`)
          router.refresh()
        })
      }}
    />
  )
}
