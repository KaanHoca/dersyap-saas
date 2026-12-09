'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { AlertCircle, Loader2, Send } from 'lucide-react'

import { eserVer } from './actions'
import { HEPSI, type FormState } from '../ortak'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

type Secenek = { id: string; name: string }

export function EserVerDialog({ tenantSlug, today, students, pieces, staff }: {
  tenantSlug: string
  today: string
  students: Secenek[]
  pieces: Secenek[]
  staff: Secenek[]
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [state, setState] = useState<FormState>({})
  const [studentId, setStudentId] = useState('')
  const [pieceId, setPieceId] = useState('')
  const [teacherId, setTeacherId] = useState(HEPSI)

  const studentItems = Object.fromEntries(students.map((s) => [s.id, s.name]))
  const pieceItems = Object.fromEntries(pieces.map((s) => [s.id, s.name]))
  const staffItems: Record<string, string> = { [HEPSI]: 'Belirtilmedi', ...Object.fromEntries(staff.map((s) => [s.id, s.name])) }

  function onSubmit(fd: FormData) {
    fd.set('studentId', studentId)
    fd.set('pieceId', pieceId)
    fd.set('teacherId', teacherId)
    startTransition(async () => {
      const r = await eserVer(tenantSlug, state, fd)
      if (r.success) {
        setOpen(false); setStudentId(''); setPieceId('')
        toast.success('Eser öğrenciye verildi.'); router.refresh()
      } else setState(r)
    })
  }
  const err = (n: string) =>
    state.fieldErrors?.[n] ? <p className="text-xs text-destructive">{state.fieldErrors[n]}</p> : null

  return (
    <Dialog open={open} onOpenChange={(n) => { setOpen(n); if (n) setState({}) }}>
      <DialogTrigger render={<Button variant="outline" />}><Send className="size-4" />Öğrenciye eser ver</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>Öğrenciye eser ver</DialogTitle></DialogHeader>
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
          <div className="grid gap-2">
            <Label>Eser *</Label>
            <Select items={pieceItems} value={pieceId} onValueChange={(v) => setPieceId(v ?? '')}>
              <SelectTrigger className="w-full"><SelectValue placeholder="Eser seçin" /></SelectTrigger>
              <SelectContent>
                {pieces.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
              </SelectContent>
            </Select>
            {err('pieceId')}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label>Öğretmen</Label>
              <Select items={staffItems} value={teacherId} onValueChange={(v) => setTeacherId(v ?? HEPSI)}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={HEPSI}>Belirtilmedi</SelectItem>
                  {staff.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="ev-date">Başlangıç *</Label>
              <Input id="ev-date" name="startedOn" type="date" defaultValue={today} required />
              {err('startedOn')}
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>İptal</Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="size-4 animate-spin" />}Ver
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
