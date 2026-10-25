'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, Loader2, Pencil, Plus } from 'lucide-react'

import { odevEkle, odevGuncelle, type OdevFormState } from './actions'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

export type Odev = {
  id: string
  title: string
  description: string | null
  class_group_id: string | null
  subject_id: string | null
  assigned_date: string
  due_date: string | null
}

export function OdevDialog({
  tenantSlug,
  groups,
  subjects,
  today,
  defaultDue,
  showSubject,
  odev,
  trigger,
}: {
  tenantSlug: string
  groups: { id: string; name: string }[]
  subjects: { id: string; name: string }[]
  today: string
  defaultDue?: string
  /** homework.subject_link kapalıysa branş alanı formda yer almaz. */
  showSubject: boolean
  odev?: Odev
  trigger?: 'button' | 'icon'
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [state, setState] = useState<OdevFormState>({})

  const isEdit = Boolean(odev)
  const action = isEdit ? odevGuncelle.bind(null, tenantSlug, odev!.id) : odevEkle.bind(null, tenantSlug)

  const groupItems = { none: 'Grup seçilmedi', ...Object.fromEntries(groups.map((g) => [g.id, g.name])) }
  const subjectItems = { none: 'Branş seçilmedi', ...Object.fromEntries(subjects.map((s) => [s.id, s.name])) }

  function onSubmit(fd: FormData) {
    startTransition(async () => {
      const r = await action(state, fd)
      if (r.success) { setOpen(false); router.refresh() }
      else setState(r)
    })
  }

  const err = (n: string) =>
    state.fieldErrors?.[n] ? <p className="text-xs text-destructive">{state.fieldErrors[n]}</p> : null

  return (
    <Dialog open={open} onOpenChange={(n) => { setOpen(n); if (n) setState({}) }}>
      <DialogTrigger render={trigger === 'icon' ? <Button variant="ghost" size="icon-sm" aria-label="Düzenle" /> : <Button />}>
        {trigger === 'icon' ? <Pencil className="size-4" /> : <><Plus className="size-4" />Yeni Ödev</>}
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Ödevi düzenle' : 'Yeni ödev'}</DialogTitle>
        </DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); onSubmit(new FormData(e.currentTarget)) }} className="flex flex-col gap-4">
          {state.error && (
            <Alert variant="destructive"><AlertCircle /><AlertDescription>{state.error}</AlertDescription></Alert>
          )}

          <div className="grid gap-2">
            <Label htmlFor="o-title">Başlık *</Label>
            <Input id="o-title" name="title" defaultValue={odev?.title ?? ''} required autoFocus />
            {err('title')}
          </div>

          <div className={showSubject ? 'grid grid-cols-2 gap-3' : 'grid gap-3'}>
            <div className="grid gap-2">
              <Label htmlFor="o-group">Grup / Sınıf</Label>
              <Select name="classGroupId" defaultValue={odev?.class_group_id ?? 'none'} items={groupItems}>
                <SelectTrigger id="o-group"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Grup seçilmedi</SelectItem>
                  {groups.map((g) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {showSubject && (
            <div className="grid gap-2">
              <Label htmlFor="o-subject">Branş</Label>
              <Select name="subjectId" defaultValue={odev?.subject_id ?? 'none'} items={subjectItems}>
                <SelectTrigger id="o-subject"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Branş seçilmedi</SelectItem>
                  {subjects.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="o-assigned">Veriliş tarihi *</Label>
              <Input id="o-assigned" name="assignedDate" type="date" defaultValue={odev?.assigned_date ?? today} required />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="o-due">Teslim tarihi</Label>
              <Input id="o-due" name="dueDate" type="date" defaultValue={odev?.due_date ?? defaultDue ?? ''} />
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="o-desc">Açıklama</Label>
            <Textarea id="o-desc" name="description" rows={3} defaultValue={odev?.description ?? ''} placeholder="Ödev detayları…" />
          </div>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>İptal</Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="size-4 animate-spin" />}
              {isEdit ? 'Kaydet' : 'Ekle'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
