'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { AlertCircle, AlertTriangle, CheckCircle2, Loader2, Plus, Search } from 'lucide-react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { formatCurrency, formatDate } from '@/lib/format'
import { cn } from '@/lib/utils'
import { WEEKDAYS, formatTime, isoWeekdayOfKey, weekdayShort } from '@/lib/schedule'
import { bireyselOlustur, slotCakismaKontrol, type SlotCakisma } from './actions'

type Opt = { id: string; name: string }
export type SihirbazSecenekleri = {
  students: Opt[]
  subjects: Opt[]
  teachers: (Opt & { availability: { day: number; start: string; end: string }[] })[]
  classrooms: (Opt & { equipment: string[] })[]
  showClassroom: boolean
  showEquipment: boolean
  subjectTerm: string
  roomTerm: string
  today: string
  /** Ders başı ücretli kurum (lesson_packages.pay_per_lesson). */
  payPerLesson: boolean
  /** Kurumun standart ders ücreti; ücret boş bırakılırsa bu uygulanır. */
  standardFee: number | null
}

const KIND_LABEL: Record<string, string> = {
  teacher: 'Öğretmen dolu',
  classroom: 'Oda dolu',
  student: 'Öğrencinin başka dersi var',
  availability: 'Öğretmen müsait değil',
  closed: 'Kurum kapalı',
  holiday: 'Tatil (ders üretilmez)',
}
const HARD = new Set(['teacher', 'classroom'])
const DURATIONS = [30, 40, 45, 60, 90]

function addMinutes(t: string, m: number): string {
  const [h, mm] = t.split(':').map(Number)
  const x = h! * 60 + mm! + m
  return `${String(Math.floor(x / 60) % 24).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`
}

export function BireyselSihirbaz({
  tenantSlug,
  secenekler,
  defaultStudentId,
}: {
  tenantSlug: string
  secenekler: SihirbazSecenekleri
  defaultStudentId?: string
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')
  const [conflicts, setConflicts] = useState<SlotCakisma[] | null>(null)

  const [studentFilter, setStudentFilter] = useState('')
  const [studentId, setStudentId] = useState(defaultStudentId ?? '')
  const [subjectId, setSubjectId] = useState('')
  const [teacherId, setTeacherId] = useState('')
  const [classroomId, setClassroomId] = useState('')
  const [startDate, setStartDate] = useState(secenekler.today)
  const [endDate, setEndDate] = useState('')
  const [startTime, setStartTime] = useState('17:00')
  const [duration, setDuration] = useState('45')
  const [lessonFee, setLessonFee] = useState('')

  // Gün, başlangıç tarihinin haftagünü; tarih değişince gün de değişir.
  const dayOfWeek = /^\d{4}-\d{2}-\d{2}$/.test(startDate) ? isoWeekdayOfKey(startDate) : 1
  const endTime = addMinutes(startTime, Number(duration) || 45)
  const teacher = secenekler.teachers.find((t) => t.id === teacherId)

  const students = useMemo(() => {
    const q = studentFilter.trim().toLocaleLowerCase('tr-TR')
    const list = q ? secenekler.students.filter((s) => s.name.toLocaleLowerCase('tr-TR').includes(q)) : secenekler.students
    return list.slice(0, 200)
  }, [studentFilter, secenekler.students])

  function reset() {
    setConflicts(null)
    setError('')
  }

  const ready = studentId && subjectId && teacherId && startDate && startTime

  function kontrol() {
    if (!ready) { setError('Öğrenci, enstrüman, öğretmen, tarih ve saat seçin.'); return }
    setError('')
    startTransition(async () => {
      const r = await slotCakismaKontrol(tenantSlug, {
        dayOfWeek, startTime, endTime, teacherId, classroomId, studentId, from: startDate, weeks: 8,
      })
      if (r.error) { setError(r.error); return }
      setConflicts(r.conflicts ?? [])
    })
  }

  function olustur() {
    startTransition(async () => {
      const r = await bireyselOlustur(tenantSlug, {
        studentId, subjectId, teacherId, classroomId, dayOfWeek, startTime, endTime,
        startDate, endDate, lessonFee, name: '',
      })
      if (r.error) { setError(r.error); return }
      toast.success('Bireysel ders oluşturuldu.')
      setOpen(false)
      router.push(`/${tenantSlug}/bireysel/${r.id}`)
    })
  }

  const hard = (conflicts ?? []).filter((c) => HARD.has(c.kind))
  const soft = (conflicts ?? []).filter((c) => !HARD.has(c.kind))
  const items = (a: Opt[]) => Object.fromEntries(a.map((o) => [o.id, o.name]))

  return (
    <Dialog open={open} onOpenChange={(n) => { setOpen(n); if (n) reset() }}>
      <DialogTrigger render={<Button />}>
        <Plus className="size-4" />Bireysel ders
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader><DialogTitle>Yeni bireysel ders</DialogTitle></DialogHeader>
        <div className="flex max-h-[70vh] flex-col gap-4 overflow-y-auto pr-1">
          {error && <Alert variant="destructive"><AlertCircle /><AlertDescription>{error}</AlertDescription></Alert>}

          <div className="grid gap-2">
            <Label>Öğrenci *</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
              <Input className="pl-8" placeholder="Öğrenci ara…" value={studentFilter} onChange={(e) => setStudentFilter(e.target.value)} />
            </div>
            <Select items={items(secenekler.students)} value={studentId} onValueChange={(v) => { setStudentId(v ?? ''); reset() }}>
              <SelectTrigger><SelectValue placeholder="Öğrenci seçin" /></SelectTrigger>
              <SelectContent>
                {students.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label>{secenekler.subjectTerm} *</Label>
              <Select items={items(secenekler.subjects)} value={subjectId} onValueChange={(v) => setSubjectId(v ?? '')}>
                <SelectTrigger><SelectValue placeholder="Seçin" /></SelectTrigger>
                <SelectContent>
                  {secenekler.subjects.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>Öğretmen *</Label>
              <Select items={items(secenekler.teachers)} value={teacherId} onValueChange={(v) => { setTeacherId(v ?? ''); reset() }}>
                <SelectTrigger><SelectValue placeholder="Seçin" /></SelectTrigger>
                <SelectContent>
                  {secenekler.teachers.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          {teacher && teacher.availability.length > 0 && (
            <p className="-mt-2 text-xs text-muted-foreground">
              Müsait: {teacher.availability.map((a) => `${weekdayShort(a.day)} ${formatTime(a.start)}–${formatTime(a.end)}`).join(', ')}
            </p>
          )}

          <div className="grid grid-cols-3 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="bs-date">İlk ders *</Label>
              <Input id="bs-date" type="date" value={startDate} onChange={(e) => { setStartDate(e.target.value); reset() }} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="bs-time">Saat *</Label>
              <Input id="bs-time" type="time" value={startTime} onChange={(e) => { setStartTime(e.target.value); reset() }} />
            </div>
            <div className="grid gap-2">
              <Label>Süre</Label>
              <Select
                items={Object.fromEntries(DURATIONS.map((d) => [String(d), `${d} dk`]))}
                value={duration}
                onValueChange={(v) => { setDuration(v ?? '45'); reset() }}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {DURATIONS.map((d) => <SelectItem key={d} value={String(d)}>{d} dk</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <p className="-mt-2 text-xs text-muted-foreground">
            Her hafta {WEEKDAYS.find((d) => d.value === dayOfWeek)?.label} {startTime}–{endTime}
          </p>

          {secenekler.showClassroom && (
            <div className="grid gap-2">
              <Label>{secenekler.roomTerm}</Label>
              <Select
                items={{ '': 'Seçilmedi', ...Object.fromEntries(secenekler.classrooms.map((r) => [r.id, r.name])) }}
                value={classroomId}
                onValueChange={(v) => { setClassroomId(v ?? ''); reset() }}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Seçilmedi</SelectItem>
                  {secenekler.classrooms.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.name}
                      {secenekler.showEquipment && r.equipment.length > 0 && (
                        <span className="ml-1 text-xs text-muted-foreground">({r.equipment.join(', ')})</span>
                      )}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="bs-end">Bitiş tarihi</Label>
              <Input id="bs-end" type="date" value={endDate} min={startDate} onChange={(e) => setEndDate(e.target.value)} />
              <p className="text-xs text-muted-foreground">Boş: süresiz (dersler ileriye otomatik üretilir).</p>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="bs-fee">Ders başı ücret</Label>
              <Input
                id="bs-fee"
                inputMode="decimal"
                value={lessonFee}
                onChange={(e) => setLessonFee(e.target.value)}
                placeholder={secenekler.standardFee ? `Standart: ${formatCurrency(secenekler.standardFee)}` : 'İsteğe bağlı'}
              />
              <p className={cn('text-xs', secenekler.payPerLesson && !secenekler.standardFee && !lessonFee.trim() ? 'text-amber-700 dark:text-amber-400' : 'text-muted-foreground')}>
                {secenekler.standardFee
                  ? 'Boş bırakırsanız standart ücret uygulanır; bu derse özel ücret varsa yazın.'
                  : secenekler.payPerLesson
                    ? 'Ücret girilmezse yapılan dersler hesaba tutarsız yazılır.'
                    : 'Ders başı ücretlendirme ve raporlar için.'}
              </p>
            </div>
          </div>

          {conflicts && (
            conflicts.length === 0 ? (
              <Alert>
                <CheckCircle2 className="text-emerald-600" />
                <AlertDescription>Önümüzdeki 8 haftada çakışma yok.</AlertDescription>
              </Alert>
            ) : (
              <Alert variant={hard.length ? 'destructive' : 'default'}>
                <AlertTriangle />
                <AlertDescription>
                  <ul className="flex max-h-40 flex-col gap-0.5 overflow-y-auto">
                    {conflicts.map((c, i) => (
                      <li key={i}>
                        <span className="tabular-nums">{formatDate(c.on_date)}</span> ·{' '}
                        <span className="font-medium">{KIND_LABEL[c.kind] ?? c.kind}</span>: {c.detail}
                      </li>
                    ))}
                  </ul>
                  {hard.length > 0 && (
                    <p className="mt-1 text-xs">
                      Çakışan tarihlerde ders üretilmez. Başka saat seçebilir ya da yine de oluşturup o dersleri sonra taşıyabilirsiniz.
                    </p>
                  )}
                  {hard.length === 0 && soft.length > 0 && <p className="mt-1 text-xs">Uyarılar kaydı engellemez.</p>}
                </AlertDescription>
              </Alert>
            )
          )}
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Vazgeç</Button>
          {conflicts === null ? (
            <Button onClick={kontrol} disabled={isPending || !ready}>
              {isPending && <Loader2 className="size-4 animate-spin" />}Uygunluğu kontrol et
            </Button>
          ) : (
            <Button onClick={olustur} disabled={isPending}>
              {isPending && <Loader2 className="size-4 animate-spin" />}
              {conflicts.length ? 'Yine de oluştur' : 'Oluştur'}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
