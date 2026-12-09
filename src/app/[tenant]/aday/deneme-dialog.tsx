'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { toast } from 'sonner'
import { AlertTriangle, CalendarPlus, Loader2 } from 'lucide-react'

import { denemeDersiOlustur } from './deneme-actions'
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
import { cakismaKontrol } from '@/app/[tenant]/takvim/_ders/actions'

type Secenek = { id: string; name: string }
type Cakisma = { kind: string; detail: string }

/** Kesin engel: öğretmen ya da oda başka derste. Diğerleri uyarıdır. */
const ENGEL = new Set(['teacher', 'classroom'])

function ekleDakika(time: string, dk: number): string {
  const [h, m] = time.split(':').map(Number)
  const t = (h ?? 0) * 60 + (m ?? 0) + dk
  if (t >= 24 * 60) return '23:59'
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
}

export function DenemeDialog({
  tenantSlug,
  leadId,
  leadName,
  subjects,
  teachers,
  classrooms,
  subjectLabel,
  classroomLabel,
}: {
  tenantSlug: string
  leadId: string
  leadName: string
  subjects: Secenek[]
  teachers: Secenek[]
  classrooms: Secenek[] | null
  subjectLabel: string
  classroomLabel: string
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [subjectId, setSubjectId] = useState('')
  const [teacherId, setTeacherId] = useState('')
  const [classroomId, setClassroomId] = useState('none')
  const [date, setDate] = useState('')
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [conflicts, setConflicts] = useState<Cakisma[]>([])
  const [created, setCreated] = useState<string | null>(null)

  const subjectItems = Object.fromEntries(subjects.map((s) => [s.id, s.name]))
  const teacherItems = Object.fromEntries(teachers.map((s) => [s.id, s.name]))
  const classroomItems = { none: 'Seçilmedi', ...Object.fromEntries((classrooms ?? []).map((c) => [c.id, c.name])) }
  const blocked = conflicts.some((c) => ENGEL.has(c.kind))

  function sifirla() {
    setError(null)
    setConflicts([])
    setCreated(null)
  }

  async function onizle(next: { teacherId: string; classroomId: string; date: string; startTime: string; endTime: string }) {
    if (!next.date || !next.startTime || !next.endTime || !next.teacherId) {
      setConflicts([])
      return
    }
    const r = await cakismaKontrol(tenantSlug, {
      date: next.date,
      startTime: next.startTime,
      endTime: next.endTime,
      teacherId: next.teacherId,
      classroomId: next.classroomId === 'none' ? null : next.classroomId,
    })
    setConflicts(r.conflicts ?? [])
  }

  function guncelle(patch: Partial<{ teacherId: string; classroomId: string; date: string; startTime: string; endTime: string }>) {
    const next = { teacherId, classroomId, date, startTime, endTime, ...patch }
    if (patch.teacherId !== undefined) setTeacherId(next.teacherId)
    if (patch.classroomId !== undefined) setClassroomId(next.classroomId)
    if (patch.date !== undefined) setDate(next.date)
    if (patch.startTime !== undefined) {
      setStartTime(next.startTime)
      // Bitiş boşsa ya da başlangıçtan önceyse varsayılan 30 dk.
      if (next.startTime && (!endTime || endTime <= next.startTime)) {
        next.endTime = ekleDakika(next.startTime, 30)
        setEndTime(next.endTime)
      }
    }
    if (patch.endTime !== undefined) setEndTime(next.endTime)
    startTransition(() => { void onizle(next) })
  }

  function kaydet() {
    setError(null)
    startTransition(async () => {
      const r = await denemeDersiOlustur(tenantSlug, leadId, {
        subjectId,
        teacherId,
        classroomId: classroomId === 'none' ? null : classroomId,
        date,
        startTime,
        endTime,
      })
      if (r.error) {
        setError(r.error)
        return
      }
      toast.success('Deneme dersi oluşturuldu.')
      setCreated(r.sessionId ?? null)
      router.refresh()
    })
  }

  return (
    <Dialog open={open} onOpenChange={(n) => { setOpen(n); if (n) sifirla() }}>
      <DialogTrigger
        render={<Button size="icon-sm" variant="ghost" className="text-muted-foreground hover:text-primary" aria-label="Deneme dersi" title="Deneme dersi" />}
      >
        <CalendarPlus className="size-4" />
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Deneme dersi — {leadName}</DialogTitle>
        </DialogHeader>

        {created ? (
          <div className="flex flex-col gap-3">
            <Alert>
              <AlertDescription>Deneme dersi takvime eklendi.</AlertDescription>
            </Alert>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Kapat</Button>
              <Link
                href={`/${tenantSlug}/takvim/${created}`}
                className="inline-flex h-8 items-center justify-center rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90"
              >
                Dersi aç
              </Link>
            </DialogFooter>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (blocked) return
              kaydet()
            }}
            className="flex flex-col gap-4"
          >
            {error && (
              <Alert variant="destructive">
                <AlertTriangle />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <div className="grid gap-2">
              <Label htmlFor="t-subject">{subjectLabel} *</Label>
              <Select items={subjectItems} value={subjectId} onValueChange={(v) => setSubjectId(v ?? '')}>
                <SelectTrigger id="t-subject"><SelectValue placeholder="Seçin" /></SelectTrigger>
                <SelectContent>
                  {subjects.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="t-teacher">Öğretmen *</Label>
              <Select items={teacherItems} value={teacherId} onValueChange={(v) => guncelle({ teacherId: v ?? '' })}>
                <SelectTrigger id="t-teacher"><SelectValue placeholder="Seçin" /></SelectTrigger>
                <SelectContent>
                  {teachers.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-3 grid gap-2 sm:col-span-1">
                <Label htmlFor="t-date">Tarih *</Label>
                <Input id="t-date" type="date" value={date} onChange={(e) => guncelle({ date: e.target.value })} required />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="t-start">Başlangıç *</Label>
                <Input id="t-start" type="time" value={startTime} onChange={(e) => guncelle({ startTime: e.target.value })} required />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="t-end">Bitiş *</Label>
                <Input id="t-end" type="time" value={endTime} onChange={(e) => guncelle({ endTime: e.target.value })} required />
              </div>
            </div>
            {classrooms && (
              <div className="grid gap-2">
                <Label htmlFor="t-room">{classroomLabel}</Label>
                <Select items={classroomItems} value={classroomId} onValueChange={(v) => guncelle({ classroomId: v ?? 'none' })}>
                  <SelectTrigger id="t-room"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Seçilmedi</SelectItem>
                    {classrooms.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
            {conflicts.length > 0 && (
              <Alert variant={blocked ? 'destructive' : 'default'}>
                <AlertTriangle />
                <AlertDescription>
                  <ul className="list-disc pl-4">
                    {conflicts.map((c, i) => <li key={i}>{c.detail}</li>)}
                  </ul>
                  {blocked && <p className="mt-1 font-medium">Bu saat seçilemez; farklı bir zaman deneyin.</p>}
                </AlertDescription>
              </Alert>
            )}
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setOpen(false)}>İptal</Button>
              <Button type="submit" disabled={isPending || blocked || !subjectId || !teacherId}>
                {isPending && <Loader2 className="size-4 animate-spin" />}
                Oluştur
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
