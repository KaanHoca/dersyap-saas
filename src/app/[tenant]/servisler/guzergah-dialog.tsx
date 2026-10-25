'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, Loader2, Pencil, Plus } from 'lucide-react'

import { guzergahEkle, guzergahGuncelle, type ServisFormState } from './actions'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

export const DIRECTIONS = [
  { value: 'both', label: 'Alış + Bırakış' },
  { value: 'pickup', label: 'Alış' },
  { value: 'dropoff', label: 'Bırakış' },
]

export type Guzergah = {
  id: string
  name: string
  vehicle_id: string | null
  direction: string
  description: string | null
}

export function GuzergahDialog({ tenantSlug, vehicles, guzergah, trigger, defaultDirection }: {
  tenantSlug: string
  vehicles: { id: string; plate: string }[]
  guzergah?: Guzergah
  trigger?: 'button' | 'icon'
  defaultDirection?: string
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [state, setState] = useState<ServisFormState>({})
  const isEdit = Boolean(guzergah)
  const action = isEdit ? guzergahGuncelle.bind(null, tenantSlug, guzergah!.id) : guzergahEkle.bind(null, tenantSlug)

  const vehicleItems = { none: 'Araç seçilmedi', ...Object.fromEntries(vehicles.map((v) => [v.id, v.plate])) }
  const dirItems = Object.fromEntries(DIRECTIONS.map((d) => [d.value, d.label]))

  function onSubmit(fd: FormData) {
    startTransition(async () => {
      const r = await action(state, fd)
      if (r.success) { setOpen(false); router.refresh() } else setState(r)
    })
  }
  const err = (n: string) => state.fieldErrors?.[n] ? <p className="text-xs text-destructive">{state.fieldErrors[n]}</p> : null

  return (
    <Dialog open={open} onOpenChange={(n) => { setOpen(n); if (n) setState({}) }}>
      <DialogTrigger render={trigger === 'icon' ? <Button variant="ghost" size="icon-sm" aria-label="Düzenle" /> : <Button />}>
        {trigger === 'icon' ? <Pencil className="size-4" /> : <><Plus className="size-4" />Güzergah</>}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>{isEdit ? 'Güzergahı düzenle' : 'Yeni güzergah'}</DialogTitle></DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); onSubmit(new FormData(e.currentTarget)) }} className="flex flex-col gap-4">
          {state.error && <Alert variant="destructive"><AlertCircle /><AlertDescription>{state.error}</AlertDescription></Alert>}
          <div className="grid gap-2">
            <Label htmlFor="r-name">Güzergah adı *</Label>
            <Input id="r-name" name="name" defaultValue={guzergah?.name ?? ''} required autoFocus placeholder="Örn. Merkez - Batıkent" />
            {err('name')}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="r-vehicle">Araç</Label>
              <Select name="vehicleId" defaultValue={guzergah?.vehicle_id ?? 'none'} items={vehicleItems}>
                <SelectTrigger id="r-vehicle"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Araç seçilmedi</SelectItem>
                  {vehicles.map((v) => <SelectItem key={v.id} value={v.id}>{v.plate}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="r-dir">Yön</Label>
              <Select name="direction" defaultValue={guzergah?.direction ?? defaultDirection ?? 'both'} items={dirItems}>
                <SelectTrigger id="r-dir"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {DIRECTIONS.map((d) => <SelectItem key={d.value} value={d.value}>{d.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="r-desc">Açıklama</Label>
            <Textarea id="r-desc" name="description" rows={2} defaultValue={guzergah?.description ?? ''} />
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
