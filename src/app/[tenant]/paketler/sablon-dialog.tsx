'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { AlertCircle, Loader2, Pencil, Plus } from 'lucide-react'

import { sablonEkle, sablonGuncelle, type PaketFormState } from './actions'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

export type PaketSablonu = {
  id: string
  name: string
  subject_id: string | null
  lesson_count: number
  session_minutes: number | null
  price: number
  validity_days: number | null
  is_active: boolean
}

const YOK = 'none'

export function SablonDialog({ tenantSlug, sablon, subjects, subjectLabel, showExpiry, trigger }: {
  tenantSlug: string
  sablon?: PaketSablonu
  subjects: { id: string; name: string }[]
  /** Kurum terminolojisindeki "Branş" karşılığı. */
  subjectLabel: string
  /** lesson_packages.expiry kapalıysa geçerlilik alanı yok. */
  showExpiry: boolean
  trigger?: 'button' | 'icon'
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [state, setState] = useState<PaketFormState>({})
  const [subjectId, setSubjectId] = useState<string>(sablon?.subject_id ?? YOK)

  const isEdit = Boolean(sablon)
  const action = isEdit ? sablonGuncelle.bind(null, tenantSlug, sablon!.id) : sablonEkle.bind(null, tenantSlug)
  const items: Record<string, string> = { [YOK]: 'Seçilmedi', ...Object.fromEntries(subjects.map((s) => [s.id, s.name])) }

  function onSubmit(fd: FormData) {
    startTransition(async () => {
      const r = await action(state, fd)
      if (r.success) {
        setOpen(false)
        toast.success(isEdit ? 'Şablon güncellendi.' : 'Şablon eklendi.')
        router.refresh()
      } else setState(r)
    })
  }
  const err = (n: string) =>
    state.fieldErrors?.[n] ? <p className="text-xs text-destructive">{state.fieldErrors[n]}</p> : null

  return (
    <Dialog open={open} onOpenChange={(n) => { setOpen(n); if (n) { setState({}); setSubjectId(sablon?.subject_id ?? YOK) } }}>
      <DialogTrigger render={trigger === 'icon' ? <Button variant="ghost" size="icon-sm" aria-label="Düzenle" title="Düzenle" /> : <Button variant="outline" size="sm" />}>
        {trigger === 'icon' ? <Pencil className="size-4" /> : <><Plus className="size-4" />Yeni şablon</>}
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader><DialogTitle>{isEdit ? 'Paket şablonunu düzenle' : 'Yeni paket şablonu'}</DialogTitle></DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); onSubmit(new FormData(e.currentTarget)) }} className="flex flex-col gap-4">
          {state.error && <Alert variant="destructive"><AlertCircle /><AlertDescription>{state.error}</AlertDescription></Alert>}
          <div className="grid gap-2">
            <Label htmlFor="s-name">Ad *</Label>
            <Input id="s-name" name="name" defaultValue={sablon?.name ?? ''} placeholder="Örn. 8 derslik piyano paketi" required autoFocus />
            {err('name')}
          </div>
          <div className="grid gap-2">
            <Label>{subjectLabel}</Label>
            <input type="hidden" name="subjectId" value={subjectId === YOK ? '' : subjectId} />
            <Select items={items} value={subjectId} onValueChange={(v) => setSubjectId(v ?? YOK)}>
              <SelectTrigger><SelectValue placeholder="Seçilmedi" /></SelectTrigger>
              <SelectContent>
                <SelectItem value={YOK}>Seçilmedi</SelectItem>
                {subjects.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="s-count">Ders sayısı *</Label>
              <Input id="s-count" name="lessonCount" type="number" min={1} max={500} defaultValue={sablon?.lesson_count ?? 8} required />
              {err('lessonCount')}
            </div>
            <div className="grid gap-2">
              <Label htmlFor="s-min">Ders süresi (dk)</Label>
              <Input id="s-min" name="sessionMinutes" type="number" min={5} max={600} defaultValue={sablon?.session_minutes ?? ''} placeholder="45" />
              {err('sessionMinutes')}
            </div>
          </div>
          <div className={showExpiry ? 'grid grid-cols-2 gap-3' : 'grid gap-3'}>
            <div className="grid gap-2">
              <Label htmlFor="s-price">Fiyat *</Label>
              <Input id="s-price" name="price" inputMode="decimal" defaultValue={sablon?.price ?? ''} required />
              {err('price')}
            </div>
            {showExpiry && (
              <div className="grid gap-2">
                <Label htmlFor="s-valid">Geçerlilik (gün)</Label>
                <Input id="s-valid" name="validityDays" type="number" min={1} max={3650} defaultValue={sablon?.validity_days ?? ''} placeholder="Süresiz" />
                {err('validityDays')}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>İptal</Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="size-4 animate-spin" />}{isEdit ? 'Kaydet' : 'Ekle'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
