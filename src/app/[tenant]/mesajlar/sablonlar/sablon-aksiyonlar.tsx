'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { AlertCircle, Loader2, Pencil, Undo2 } from 'lucide-react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { sablonKaydet, sablonVarsayilanaDon, type SablonFormState } from './actions'

export function SablonDialog({ tenantSlug, eventCode, olayAdi, subject, body, isActive }: {
  tenantSlug: string
  eventCode: string
  olayAdi: string
  /** Gösterilen (kurum şablonu ya da varsayılan) değerler. */
  subject: string
  body: string
  isActive: boolean
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [state, setState] = useState<SablonFormState>({})
  const [aktif, setAktif] = useState(isActive)

  function kaydet(fd: FormData) {
    startTransition(async () => {
      const r = await sablonKaydet(tenantSlug, {
        eventCode,
        subject: String(fd.get('subject') ?? ''),
        body: String(fd.get('body') ?? ''),
        isActive: aktif,
      })
      if (r.success) { setOpen(false); toast.success('Şablon kaydedildi.'); router.refresh() }
      else setState(r)
    })
  }
  const err = (n: string) =>
    state.fieldErrors?.[n] ? <p className="text-xs text-destructive">{state.fieldErrors[n]}</p> : null

  return (
    <Dialog open={open} onOpenChange={(n) => { setOpen(n); if (n) { setState({}); setAktif(isActive) } }}>
      <DialogTrigger render={<Button variant="outline" size="sm" />}>
        <Pencil className="size-4" />Düzenle
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader><DialogTitle>{olayAdi} şablonu</DialogTitle></DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); kaydet(new FormData(e.currentTarget)) }} className="flex flex-col gap-4">
          {state.error && <Alert variant="destructive"><AlertCircle /><AlertDescription>{state.error}</AlertDescription></Alert>}
          <div className="grid gap-2">
            <Label htmlFor="s-subject">Konu</Label>
            <Input id="s-subject" name="subject" defaultValue={subject} maxLength={200} />
            {err('subject')}
          </div>
          <div className="grid gap-2">
            <Label htmlFor="s-body">Metin *</Label>
            <Textarea id="s-body" name="body" rows={6} defaultValue={body} required maxLength={2000} />
            {err('body')}
          </div>
          <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
            <div>
              <Label htmlFor="s-aktif">Etkin</Label>
              <p className="text-xs text-muted-foreground">Kapalıyken kurum şablonu yerine yerleşik metin kullanılır.</p>
            </div>
            <Switch id="s-aktif" checked={aktif} onCheckedChange={setAktif} />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>İptal</Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="size-4 animate-spin" />}Kaydet
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function VarsayilanaDon({ tenantSlug, eventCode }: { tenantSlug: string; eventCode: string }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  function don() {
    if (!window.confirm('Kurum şablonu silinsin ve varsayılan metne dönülsün mü?')) return
    startTransition(async () => {
      const r = await sablonVarsayilanaDon(tenantSlug, eventCode)
      if (r.error) toast.error(r.error)
      else { toast.success('Varsayılan metne dönüldü.'); router.refresh() }
    })
  }
  return (
    <Button size="sm" variant="ghost" className="text-muted-foreground" onClick={don} disabled={isPending}>
      <Undo2 className="size-4" />Varsayılana dön
    </Button>
  )
}
