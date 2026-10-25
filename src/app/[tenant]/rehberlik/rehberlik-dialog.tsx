'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, Loader2, Pencil, Plus } from 'lucide-react'

import { gorusmeEkle, gorusmeGuncelle, type RehberlikFormState } from './actions'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { GUIDANCE_TYPES } from '@/lib/guidance'

export type Gorusme = {
  id: string
  student_id: string
  session_date: string
  session_type: string
  topic: string | null
  notes: string | null
  counselor_id: string | null
}

export function RehberlikDialog({
  tenantSlug, students, staffList, today, gorusme, trigger, defaultSessionType, showCounselor,
}: {
  tenantSlug: string
  /** Rehber ataması özelliği açık mı; kapalıysa alan formda yer almaz. */
  showCounselor: boolean
  students: { id: string; full_name: string }[]
  staffList: { id: string; full_name: string }[]
  today: string
  gorusme?: Gorusme
  trigger?: 'button' | 'icon'
  defaultSessionType?: string
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [state, setState] = useState<RehberlikFormState>({})

  const isEdit = Boolean(gorusme)
  const action = isEdit ? gorusmeGuncelle.bind(null, tenantSlug, gorusme!.id) : gorusmeEkle.bind(null, tenantSlug)

  const studentItems = Object.fromEntries(students.map((s) => [s.id, s.full_name]))
  const typeItems = Object.fromEntries(GUIDANCE_TYPES.map((t) => [t.value, t.label]))
  const staffItems = { none: 'Belirtilmedi', ...Object.fromEntries(staffList.map((s) => [s.id, s.full_name])) }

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
        {trigger === 'icon' ? <Pencil className="size-4" /> : <><Plus className="size-4" />Yeni Görüşme</>}
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader><DialogTitle>{isEdit ? 'Görüşmeyi düzenle' : 'Yeni görüşme'}</DialogTitle></DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); onSubmit(new FormData(e.currentTarget)) }} className="flex flex-col gap-4">
          {state.error && <Alert variant="destructive"><AlertCircle /><AlertDescription>{state.error}</AlertDescription></Alert>}

          <div className="grid gap-2">
            <Label htmlFor="g-student">Öğrenci *</Label>
            <Select name="studentId" defaultValue={gorusme?.student_id ?? ''} items={studentItems}>
              <SelectTrigger id="g-student"><SelectValue placeholder="Öğrenci seçin" /></SelectTrigger>
              <SelectContent>
                {students.map((s) => <SelectItem key={s.id} value={s.id}>{s.full_name}</SelectItem>)}
              </SelectContent>
            </Select>
            {err('studentId')}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="g-date">Tarih *</Label>
              <Input id="g-date" name="sessionDate" type="date" defaultValue={gorusme?.session_date ?? today} required />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="g-type">Tür</Label>
              <Select name="sessionType" defaultValue={gorusme?.session_type ?? defaultSessionType ?? 'student'} items={typeItems}>
                <SelectTrigger id="g-type"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {GUIDANCE_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className={showCounselor ? 'grid grid-cols-2 gap-3' : 'grid gap-3'}>
            <div className="grid gap-2">
              <Label htmlFor="g-topic">Konu</Label>
              <Input id="g-topic" name="topic" defaultValue={gorusme?.topic ?? ''} />
            </div>
            {showCounselor && (
              <div className="grid gap-2">
                <Label htmlFor="g-counselor">Rehber</Label>
                <Select name="counselorId" defaultValue={gorusme?.counselor_id ?? 'none'} items={staffItems}>
                  <SelectTrigger id="g-counselor"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Belirtilmedi</SelectItem>
                    {staffList.map((s) => <SelectItem key={s.id} value={s.id}>{s.full_name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          <div className="grid gap-2">
            <Label htmlFor="g-notes">Görüşme notu</Label>
            <Textarea id="g-notes" name="notes" rows={4} defaultValue={gorusme?.notes ?? ''} />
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
