'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, AlertTriangle, Loader2, Pencil, Plus } from 'lucide-react'

import { etkinlikKaydet, type EtkinlikFormState } from './actions'
import { TUR_ETIKETLERI } from './etiketler'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'

export type EtkinlikFormu = {
  id: string
  title: string
  event_type: string
  /** İstanbul yerel 'YYYY-MM-DD' */
  date: string
  /** İstanbul yerel 'HH:MM' */
  startTime: string
  endTime: string
  location: string | null
  classroom_id: string | null
  description: string | null
}

const YOK = '__yok'

export function EtkinlikDialog({ tenantSlug, etkinlik, classrooms, classroomLabel, trigger }: {
  tenantSlug: string
  etkinlik?: EtkinlikFormu
  classrooms: { id: string; name: string }[]
  classroomLabel: string
  trigger?: 'button' | 'icon'
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [state, setState] = useState<EtkinlikFormState>({})
  const [eventType, setEventType] = useState(etkinlik?.event_type ?? 'concert')
  const [classroomId, setClassroomId] = useState(etkinlik?.classroom_id ?? YOK)

  const isEdit = Boolean(etkinlik)
  const turItems = TUR_ETIKETLERI
  const odaItems: Record<string, string> = { [YOK]: 'Seçilmedi', ...Object.fromEntries(classrooms.map((c) => [c.id, c.name])) }

  function gonder(fd: FormData, force: boolean) {
    if (force) fd.set('force', '1')
    startTransition(async () => {
      const r = await etkinlikKaydet(tenantSlug, etkinlik?.id ?? null, state, fd)
      if (r.success) { setOpen(false); router.refresh() }
      else setState(r)
    })
  }
  const err = (n: string) =>
    state.fieldErrors?.[n] ? <p className="text-xs text-destructive">{state.fieldErrors[n]}</p> : null

  return (
    <Dialog open={open} onOpenChange={(n) => { setOpen(n); if (n) setState({}) }}>
      <DialogTrigger render={trigger === 'icon' ? <Button variant="ghost" size="icon-sm" aria-label="Düzenle" /> : <Button />}>
        {trigger === 'icon' ? <Pencil className="size-4" /> : <><Plus className="size-4" />Yeni Etkinlik</>}
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader><DialogTitle>{isEdit ? 'Etkinliği düzenle' : 'Yeni etkinlik'}</DialogTitle></DialogHeader>
        <form
          onSubmit={(e) => { e.preventDefault(); gonder(new FormData(e.currentTarget), false) }}
          className="flex flex-col gap-4"
        >
          {state.error && <Alert variant="destructive"><AlertCircle /><AlertDescription>{state.error}</AlertDescription></Alert>}
          <div className="grid gap-2">
            <Label htmlFor="e-title">Başlık *</Label>
            <Input id="e-title" name="title" defaultValue={etkinlik?.title ?? ''} required autoFocus />
            {err('title')}
          </div>
          <div className="grid gap-2">
            <Label>Tür *</Label>
            <input type="hidden" name="eventType" value={eventType} />
            <Select items={turItems} value={eventType} onValueChange={(v) => setEventType(v ?? 'concert')}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(TUR_ETIKETLERI).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
              </SelectContent>
            </Select>
            {err('eventType')}
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="e-date">Tarih *</Label>
              <Input id="e-date" name="date" type="date" defaultValue={etkinlik?.date ?? ''} required />
              {err('date')}
            </div>
            <div className="grid gap-2">
              <Label htmlFor="e-start">Başlangıç *</Label>
              <Input id="e-start" name="startTime" type="time" defaultValue={etkinlik?.startTime ?? ''} required />
              {err('startTime')}
            </div>
            <div className="grid gap-2">
              <Label htmlFor="e-end">Bitiş</Label>
              <Input id="e-end" name="endTime" type="time" defaultValue={etkinlik?.endTime ?? ''} />
              {err('endTime')}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="e-location">Yer</Label>
              <Input id="e-location" name="location" defaultValue={etkinlik?.location ?? ''} placeholder="Salon, adres…" />
            </div>
            <div className="grid gap-2">
              <Label>{classroomLabel}</Label>
              <input type="hidden" name="classroomId" value={classroomId === YOK ? '' : classroomId} />
              <Select items={odaItems} value={classroomId} onValueChange={(v) => setClassroomId(v ?? YOK)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={YOK}>Seçilmedi</SelectItem>
                  {classrooms.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="e-desc">Açıklama</Label>
            <Textarea id="e-desc" name="description" rows={3} defaultValue={etkinlik?.description ?? ''} />
          </div>

          {state.conflicts && state.conflicts.length > 0 && (
            <Alert>
              <AlertTriangle />
              <AlertDescription>
                <p className="font-medium">Bu aralıkta çakışma var:</p>
                <ul className="list-disc pl-4">
                  {state.conflicts.map((c, i) => <li key={i}>{c}</li>)}
                </ul>
              </AlertDescription>
            </Alert>
          )}

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>İptal</Button>
            {state.conflicts && state.conflicts.length > 0 ? (
              <Button
                type="button"
                disabled={isPending}
                onClick={(e) => {
                  const form = e.currentTarget.closest('form')
                  if (form) gonder(new FormData(form), true)
                }}
              >
                {isPending && <Loader2 className="size-4 animate-spin" />}Yine de kaydet
              </Button>
            ) : (
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="size-4 animate-spin" />}{isEdit ? 'Kaydet' : 'Ekle'}
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
