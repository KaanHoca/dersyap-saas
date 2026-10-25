'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, Loader2, Pencil, Plus } from 'lucide-react'

import { aracEkle, aracGuncelle, type ServisFormState } from './actions'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

export type Arac = {
  id: string
  plate: string
  driver_name: string | null
  driver_phone: string | null
  capacity: number | null
  notes: string | null
}

export function AracDialog({ tenantSlug, arac, trigger, showDriver }: {
  tenantSlug: string
  arac?: Arac
  trigger?: 'button' | 'icon'
  /** transport.driver_info kapalıysa sürücü alanları formda yer almaz. */
  showDriver: boolean
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [state, setState] = useState<ServisFormState>({})
  const isEdit = Boolean(arac)
  const action = isEdit ? aracGuncelle.bind(null, tenantSlug, arac!.id) : aracEkle.bind(null, tenantSlug)

  function onSubmit(fd: FormData) {
    startTransition(async () => {
      const r = await action(state, fd)
      if (r.success) { setOpen(false); router.refresh() } else setState(r)
    })
  }
  const err = (n: string) => state.fieldErrors?.[n] ? <p className="text-xs text-destructive">{state.fieldErrors[n]}</p> : null

  return (
    <Dialog open={open} onOpenChange={(n) => { setOpen(n); if (n) setState({}) }}>
      <DialogTrigger render={trigger === 'icon' ? <Button variant="ghost" size="icon-sm" aria-label="Düzenle" /> : <Button variant="outline" />}>
        {trigger === 'icon' ? <Pencil className="size-4" /> : <><Plus className="size-4" />Araç</>}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>{isEdit ? 'Aracı düzenle' : 'Yeni araç'}</DialogTitle></DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); onSubmit(new FormData(e.currentTarget)) }} className="flex flex-col gap-4">
          {state.error && <Alert variant="destructive"><AlertCircle /><AlertDescription>{state.error}</AlertDescription></Alert>}
          <div className="grid gap-2">
            <Label htmlFor="v-plate">Plaka *</Label>
            <Input id="v-plate" name="plate" defaultValue={arac?.plate ?? ''} required autoFocus />
            {err('plate')}
          </div>
          {showDriver && (
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="v-driver">Sürücü</Label>
              <Input id="v-driver" name="driverName" defaultValue={arac?.driver_name ?? ''} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="v-phone">Sürücü telefonu</Label>
              <Input id="v-phone" name="driverPhone" type="tel" inputMode="tel" defaultValue={arac?.driver_phone ?? ''} />
              {err('driverPhone')}
            </div>
          </div>
          )}
          <div className="grid gap-2">
            <Label htmlFor="v-cap">Kapasite</Label>
            <Input id="v-cap" name="capacity" type="number" min={1} defaultValue={arac?.capacity ?? ''} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="v-notes">Not</Label>
            <Textarea id="v-notes" name="notes" rows={2} defaultValue={arac?.notes ?? ''} />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>İptal</Button>
            <Button type="submit" disabled={isPending}>{isPending && <Loader2 className="size-4 animate-spin" />}{isEdit ? 'Kaydet' : 'Ekle'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
