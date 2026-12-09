'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, Loader2, Pencil, Plus } from 'lucide-react'

import { eserKaydet } from './actions'
import { HEPSI, type FormState } from '../ortak'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'

export type Eser = {
  id: string
  title: string
  composer: string | null
  subject_id: string | null
  level_id: string | null
  notes: string | null
}

export function EserDialog({ tenantSlug, eser, subjects, levels, subjectLabel, trigger }: {
  tenantSlug: string
  eser?: Eser
  subjects: { id: string; name: string }[]
  levels: { id: string; name: string }[]
  subjectLabel: string
  trigger?: 'button' | 'icon'
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [state, setState] = useState<FormState>({})
  const [subjectId, setSubjectId] = useState(eser?.subject_id ?? HEPSI)
  const [levelId, setLevelId] = useState(eser?.level_id ?? HEPSI)

  const isEdit = Boolean(eser)
  const subjectItems: Record<string, string> = { [HEPSI]: 'Belirtilmedi', ...Object.fromEntries(subjects.map((s) => [s.id, s.name])) }
  const levelItems: Record<string, string> = { [HEPSI]: 'Belirtilmedi', ...Object.fromEntries(levels.map((s) => [s.id, s.name])) }

  function onSubmit(fd: FormData) {
    fd.set('subjectId', subjectId)
    fd.set('levelId', levelId)
    startTransition(async () => {
      const r = await eserKaydet(tenantSlug, eser?.id ?? null, state, fd)
      if (r.success) { setOpen(false); router.refresh() }
      else setState(r)
    })
  }
  const err = (n: string) =>
    state.fieldErrors?.[n] ? <p className="text-xs text-destructive">{state.fieldErrors[n]}</p> : null

  return (
    <Dialog open={open} onOpenChange={(n) => {
      setOpen(n)
      if (n) { setState({}); setSubjectId(eser?.subject_id ?? HEPSI); setLevelId(eser?.level_id ?? HEPSI) }
    }}>
      <DialogTrigger render={trigger === 'icon' ? <Button variant="ghost" size="icon-sm" aria-label="Düzenle" /> : <Button />}>
        {trigger === 'icon' ? <Pencil className="size-4" /> : <><Plus className="size-4" />Yeni eser</>}
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader><DialogTitle>{isEdit ? 'Eseri düzenle' : 'Yeni eser'}</DialogTitle></DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); onSubmit(new FormData(e.currentTarget)) }} className="flex flex-col gap-4">
          {state.error && <Alert variant="destructive"><AlertCircle /><AlertDescription>{state.error}</AlertDescription></Alert>}
          <div className="grid gap-2">
            <Label htmlFor="es-title">Eser adı *</Label>
            <Input id="es-title" name="title" defaultValue={eser?.title ?? ''} required autoFocus />
            {err('title')}
          </div>
          <div className="grid gap-2">
            <Label htmlFor="es-composer">Besteci</Label>
            <Input id="es-composer" name="composer" defaultValue={eser?.composer ?? ''} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label>{subjectLabel}</Label>
              <Select items={subjectItems} value={subjectId} onValueChange={(v) => setSubjectId(v ?? HEPSI)}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={HEPSI}>Belirtilmedi</SelectItem>
                  {subjects.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>Seviye</Label>
              <Select items={levelItems} value={levelId} onValueChange={(v) => setLevelId(v ?? HEPSI)}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={HEPSI}>Belirtilmedi</SelectItem>
                  {levels.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="es-notes">Not</Label>
            <Textarea id="es-notes" name="notes" rows={2} defaultValue={eser?.notes ?? ''} />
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
