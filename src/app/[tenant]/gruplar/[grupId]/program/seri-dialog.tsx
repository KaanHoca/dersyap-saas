'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, Loader2, Plus } from 'lucide-react'

import { seriEkle, type SeriFormState } from './actions'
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { WEEKDAYS } from '@/lib/schedule'

type Option = { id: string; name: string }

export function SeriDialog({
  tenantSlug,
  grupId,
  teachers,
  classrooms,
  showTeacher,
  showClassroom,
}: {
  tenantSlug: string
  grupId: string
  teachers: Option[]
  classrooms: Option[]
  /** academics.teacher_assignment */
  showTeacher: boolean
  /** academics.classrooms */
  showClassroom: boolean
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [state, setState] = useState<SeriFormState>({})

  const action = seriEkle.bind(null, tenantSlug, grupId)

  function onSubmit(fd: FormData) {
    startTransition(async () => {
      const r = await action(state, fd)
      if (r.success) { setOpen(false); router.refresh() }
      else setState(r)
    })
  }

  const err = (n: string) =>
    state.fieldErrors?.[n] ? <p className="text-xs text-destructive">{state.fieldErrors[n]}</p> : null
  const optMap = (a: Option[]) => Object.fromEntries(a.map((o) => [o.id, o.name]))

  return (
    <Dialog open={open} onOpenChange={(n) => { setOpen(n); if (n) setState({}) }}>
      <DialogTrigger render={<Button size="sm" />}>
        <Plus className="size-4" />
        Ders saati ekle
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Haftalık ders saati</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => { e.preventDefault(); onSubmit(new FormData(e.currentTarget)) }}
          className="flex flex-col gap-4"
        >
          {state.error && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertDescription>{state.error}</AlertDescription>
            </Alert>
          )}

          <div className="grid gap-2">
            <Label htmlFor="s-day">Gün *</Label>
            <Select
              name="dayOfWeek"
              defaultValue="1"
              items={Object.fromEntries(WEEKDAYS.map((d) => [String(d.value), d.label]))}
            >
              <SelectTrigger id="s-day">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {WEEKDAYS.map((d) => (
                  <SelectItem key={d.value} value={String(d.value)}>{d.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="s-start">Başlangıç *</Label>
              <Input id="s-start" name="startTime" type="time" defaultValue="18:00" required />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="s-end">Bitiş *</Label>
              <Input id="s-end" name="endTime" type="time" defaultValue="19:30" required />
              {err('endTime')}
            </div>
          </div>

          {(showTeacher || showClassroom) && (
            <>
            <div className="grid grid-cols-2 gap-3">
              {showTeacher && (
                <div className="grid gap-2">
                  <Label htmlFor="s-teacher">Öğretmen</Label>
                  <Select name="teacherId" defaultValue="" items={optMap(teachers)}>
                    <SelectTrigger id="s-teacher">
                      <SelectValue placeholder={teachers.length ? 'Grubun öğretmeni' : 'Personel yok'} />
                    </SelectTrigger>
                    <SelectContent>
                      {teachers.map((t) => (
                        <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              {showClassroom && (
                <div className="grid gap-2">
                  <Label htmlFor="s-room">Derslik</Label>
                  <Select name="classroomId" defaultValue="" items={optMap(classrooms)}>
                    <SelectTrigger id="s-room">
                      <SelectValue placeholder={classrooms.length ? 'Grubun dersliği' : 'Derslik yok'} />
                    </SelectTrigger>
                    <SelectContent>
                      {classrooms.map((r) => (
                        <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>

            <p className="text-xs text-muted-foreground">
              Öğretmen/derslik boş bırakılırsa grubun varsayılanı kullanılır.
            </p>
            </>
          )}

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>İptal</Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="size-4 animate-spin" />}
              Ekle
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
