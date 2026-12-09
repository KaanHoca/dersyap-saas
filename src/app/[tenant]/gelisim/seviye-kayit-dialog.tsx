'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { AlertCircle, Loader2, Plus } from 'lucide-react'

import { seviyeKaydiEkle } from './actions'
import { HEPSI, type FormState } from './ortak'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'

type Secenek = { id: string; name: string }

export function SeviyeKayitDialog({ tenantSlug, today, students, subjects, levels, staff, subjectLabel }: {
  tenantSlug: string
  today: string
  students: Secenek[]
  subjects: Secenek[]
  /** Yalnızca etkin seviyeler; etiket "Ölçek · Seviye". */
  levels: Secenek[]
  staff: Secenek[]
  subjectLabel: string
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [state, setState] = useState<FormState>({})
  const [studentId, setStudentId] = useState('')
  const [subjectId, setSubjectId] = useState(HEPSI)
  const [levelId, setLevelId] = useState('')
  const [assessedBy, setAssessedBy] = useState(HEPSI)

  const studentItems = Object.fromEntries(students.map((s) => [s.id, s.name]))
  const subjectItems: Record<string, string> = { [HEPSI]: 'Belirtilmedi', ...Object.fromEntries(subjects.map((s) => [s.id, s.name])) }
  const levelItems = Object.fromEntries(levels.map((s) => [s.id, s.name]))
  const staffItems: Record<string, string> = { [HEPSI]: 'Belirtilmedi', ...Object.fromEntries(staff.map((s) => [s.id, s.name])) }

  function onSubmit(fd: FormData) {
    fd.set('studentId', studentId)
    fd.set('subjectId', subjectId)
    fd.set('levelId', levelId)
    fd.set('assessedBy', assessedBy)
    startTransition(async () => {
      const r = await seviyeKaydiEkle(tenantSlug, state, fd)
      if (r.success) {
        setOpen(false); setStudentId(''); setLevelId('')
        toast.success('Seviye kaydı eklendi.'); router.refresh()
      } else setState(r)
    })
  }
  const err = (n: string) =>
    state.fieldErrors?.[n] ? <p className="text-xs text-destructive">{state.fieldErrors[n]}</p> : null

  return (
    <Dialog open={open} onOpenChange={(n) => { setOpen(n); if (n) setState({}) }}>
      <DialogTrigger render={<Button />}><Plus className="size-4" />Seviye kaydı ekle</DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader><DialogTitle>Seviye kaydı ekle</DialogTitle></DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); onSubmit(new FormData(e.currentTarget)) }} className="flex flex-col gap-4">
          {state.error && <Alert variant="destructive"><AlertCircle /><AlertDescription>{state.error}</AlertDescription></Alert>}
          <div className="grid gap-2">
            <Label>Öğrenci *</Label>
            <Select items={studentItems} value={studentId} onValueChange={(v) => setStudentId(v ?? '')}>
              <SelectTrigger className="w-full"><SelectValue placeholder="Öğrenci seçin" /></SelectTrigger>
              <SelectContent>
                {students.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
              </SelectContent>
            </Select>
            {err('studentId')}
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
              <Label>Seviye *</Label>
              <Select items={levelItems} value={levelId} onValueChange={(v) => setLevelId(v ?? '')}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Seviye seçin" /></SelectTrigger>
                <SelectContent>
                  {levels.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                </SelectContent>
              </Select>
              {err('levelId')}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="sk-date">Tarih *</Label>
              <Input id="sk-date" name="achievedOn" type="date" defaultValue={today} required />
              {err('achievedOn')}
            </div>
            <div className="grid gap-2">
              <Label>Değerlendiren öğretmen</Label>
              <Select items={staffItems} value={assessedBy} onValueChange={(v) => setAssessedBy(v ?? HEPSI)}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={HEPSI}>Belirtilmedi</SelectItem>
                  {staff.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="sk-note">Not</Label>
            <Textarea id="sk-note" name="note" rows={2} />
            {err('note')}
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>İptal</Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="size-4 animate-spin" />}Ekle
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
