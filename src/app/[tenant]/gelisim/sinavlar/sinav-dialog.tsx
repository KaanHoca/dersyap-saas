'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, Loader2, Pencil, Plus } from 'lucide-react'

import { sinavKaydet } from './actions'
import { HEPSI, KURUM_ETIKETLERI, type FormState } from '../ortak'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'

export type Sinav = {
  id: string
  name: string
  exam_board: string
  subject_id: string | null
  level_id: string | null
  exam_date: string
  location: string | null
  sections: string[]
  max_score: number
  notes: string | null
}

export function SinavDialog({ tenantSlug, sinav, today, subjects, levels, subjectLabel, trigger }: {
  tenantSlug: string
  sinav?: Sinav
  today: string
  subjects: { id: string; name: string }[]
  levels: { id: string; name: string }[]
  subjectLabel: string
  trigger?: 'button' | 'icon'
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [state, setState] = useState<FormState>({})
  const [board, setBoard] = useState(sinav?.exam_board ?? 'internal')
  const [subjectId, setSubjectId] = useState(sinav?.subject_id ?? HEPSI)
  const [levelId, setLevelId] = useState(sinav?.level_id ?? HEPSI)

  const isEdit = Boolean(sinav)
  const subjectItems: Record<string, string> = { [HEPSI]: 'Belirtilmedi', ...Object.fromEntries(subjects.map((s) => [s.id, s.name])) }
  const levelItems: Record<string, string> = { [HEPSI]: 'Belirtilmedi', ...Object.fromEntries(levels.map((s) => [s.id, s.name])) }

  function onSubmit(fd: FormData) {
    fd.set('examBoard', board)
    fd.set('subjectId', subjectId)
    fd.set('levelId', levelId)
    startTransition(async () => {
      const r = await sinavKaydet(tenantSlug, sinav?.id ?? null, state, fd)
      if (r.success) { setOpen(false); router.refresh() }
      else setState(r)
    })
  }
  const err = (n: string) =>
    state.fieldErrors?.[n] ? <p className="text-xs text-destructive">{state.fieldErrors[n]}</p> : null

  return (
    <Dialog open={open} onOpenChange={(n) => {
      setOpen(n)
      if (n) {
        setState({}); setBoard(sinav?.exam_board ?? 'internal')
        setSubjectId(sinav?.subject_id ?? HEPSI); setLevelId(sinav?.level_id ?? HEPSI)
      }
    }}>
      <DialogTrigger render={trigger === 'icon' ? <Button variant="ghost" size="icon-sm" aria-label="Düzenle" /> : <Button />}>
        {trigger === 'icon' ? <Pencil className="size-4" /> : <><Plus className="size-4" />Yeni sınav</>}
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader><DialogTitle>{isEdit ? 'Sınavı düzenle' : 'Yeni sınav'}</DialogTitle></DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); onSubmit(new FormData(e.currentTarget)) }} className="flex flex-col gap-4">
          {state.error && <Alert variant="destructive"><AlertCircle /><AlertDescription>{state.error}</AlertDescription></Alert>}
          <div className="grid gap-2">
            <Label htmlFor="sn-name">Sınav adı *</Label>
            <Input id="sn-name" name="name" defaultValue={sinav?.name ?? ''} required autoFocus />
            {err('name')}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label>Kurum *</Label>
              <Select items={KURUM_ETIKETLERI} value={board} onValueChange={(v) => setBoard(v ?? 'internal')}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(KURUM_ETIKETLERI).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
              {err('examBoard')}
            </div>
            <div className="grid gap-2">
              <Label htmlFor="sn-date">Tarih *</Label>
              <Input id="sn-date" name="examDate" type="date" defaultValue={sinav?.exam_date ?? today} required />
              {err('examDate')}
            </div>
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
              <Label>Hedef seviye</Label>
              <Select items={levelItems} value={levelId} onValueChange={(v) => setLevelId(v ?? HEPSI)}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={HEPSI}>Belirtilmedi</SelectItem>
                  {levels.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2 grid gap-2">
              <Label htmlFor="sn-loc">Yer</Label>
              <Input id="sn-loc" name="location" defaultValue={sinav?.location ?? ''} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="sn-max">Maks puan *</Label>
              <Input id="sn-max" name="maxScore" type="number" min={1} step="0.01" defaultValue={sinav?.max_score ?? 100} required />
              {err('maxScore')}
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="sn-sections">Bölümler</Label>
            <Input id="sn-sections" name="sections" defaultValue={sinav?.sections.join(', ') ?? ''} placeholder="Gam, Eser, Deşifre, Kulak" />
            <p className="text-xs text-muted-foreground">Virgülle ayırın. Her bölüm için ayrı puan girilir.</p>
            {err('sections')}
          </div>
          <div className="grid gap-2">
            <Label htmlFor="sn-notes">Not</Label>
            <Textarea id="sn-notes" name="notes" rows={2} defaultValue={sinav?.notes ?? ''} />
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
