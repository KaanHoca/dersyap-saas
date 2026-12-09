'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, Loader2, Pencil, Plus } from 'lucide-react'

import { seviyeKaydet } from './actions'
import { HEPSI, type FormState } from './ortak'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

export type Seviye = {
  id: string
  scale_name: string
  subject_id: string | null
  name: string
  sort_order: number
}

export function SeviyeDialog({ tenantSlug, seviye, subjects, subjectLabel, trigger }: {
  tenantSlug: string
  seviye?: Seviye
  subjects: { id: string; name: string }[]
  /** Kurum terminolojisindeki branş sözcüğü ("Enstrüman"). */
  subjectLabel: string
  trigger?: 'button' | 'icon'
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [state, setState] = useState<FormState>({})
  const [subjectId, setSubjectId] = useState<string>(seviye?.subject_id ?? HEPSI)

  const isEdit = Boolean(seviye)
  const items: Record<string, string> = { [HEPSI]: 'Tümü', ...Object.fromEntries(subjects.map((s) => [s.id, s.name])) }

  function onSubmit(fd: FormData) {
    fd.set('subjectId', subjectId)
    startTransition(async () => {
      const r = await seviyeKaydet(tenantSlug, seviye?.id ?? null, state, fd)
      if (r.success) { setOpen(false); router.refresh() }
      else setState(r)
    })
  }
  const err = (n: string) =>
    state.fieldErrors?.[n] ? <p className="text-xs text-destructive">{state.fieldErrors[n]}</p> : null

  return (
    <Dialog open={open} onOpenChange={(n) => { setOpen(n); if (n) { setState({}); setSubjectId(seviye?.subject_id ?? HEPSI) } }}>
      <DialogTrigger render={trigger === 'icon' ? <Button variant="ghost" size="icon-sm" aria-label="Düzenle" /> : <Button />}>
        {trigger === 'icon' ? <Pencil className="size-4" /> : <><Plus className="size-4" />Seviye ekle</>}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>{isEdit ? 'Seviyeyi düzenle' : 'Yeni seviye'}</DialogTitle></DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); onSubmit(new FormData(e.currentTarget)) }} className="flex flex-col gap-4">
          {state.error && <Alert variant="destructive"><AlertCircle /><AlertDescription>{state.error}</AlertDescription></Alert>}
          <div className="grid gap-2">
            <Label htmlFor="sv-scale">Ölçek adı *</Label>
            <Input id="sv-scale" name="scaleName" defaultValue={seviye?.scale_name ?? 'Kurum içi'} placeholder="Kurum içi, ABRSM…" required />
            {err('scaleName')}
          </div>
          <div className="grid gap-2">
            <Label>{subjectLabel}</Label>
            <Select items={items} value={subjectId} onValueChange={(v) => setSubjectId(v ?? HEPSI)}>
              <SelectTrigger className="w-full"><SelectValue placeholder="Tümü" /></SelectTrigger>
              <SelectContent>
                <SelectItem value={HEPSI}>Tümü</SelectItem>
                {subjects.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2 grid gap-2">
              <Label htmlFor="sv-name">Seviye adı *</Label>
              <Input id="sv-name" name="name" defaultValue={seviye?.name ?? ''} placeholder="Başlangıç, Grade 1…" required />
              {err('name')}
            </div>
            <div className="grid gap-2">
              <Label htmlFor="sv-sort">Sıra</Label>
              <Input id="sv-sort" name="sortOrder" type="number" min={0} defaultValue={seviye?.sort_order ?? 0} />
              {err('sortOrder')}
            </div>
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
