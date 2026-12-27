'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { AlertCircle, CalendarPlus, Clock, Loader2, Pencil, Snowflake, Sun, UserX } from 'lucide-react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { formatCurrency } from '@/lib/format'
import { WEEKDAYS, formatTime } from '@/lib/schedule'
import {
  bireyselGuncelle,
  dondurmaKaldir,
  ileriUret,
  kayitBitir,
  kayitDondur,
  saatDegistir,
} from '../actions'

type Opt = { id: string; name: string }

function useIslem() {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')
  function run(fn: () => Promise<{ error?: string } & Record<string, unknown>>, ok: (r: Record<string, unknown>) => string, done?: () => void) {
    setError('')
    startTransition(async () => {
      const r = await fn()
      if (r.error) { setError(r.error); toast.error(r.error); return }
      toast.success(ok(r))
      done?.()
      router.refresh()
    })
  }
  return { isPending, error, setError, run }
}

/** Haftalık saati bir tarihten itibaren değiştirir. */
export function SaatDegistirDialog({
  tenantSlug, grupId, series, teachers, classrooms, showClassroom, roomTerm, today,
}: {
  tenantSlug: string
  grupId: string
  series: { id: string; day_of_week: number; start_time: string; end_time: string; teacher_id: string | null; classroom_id: string | null }
  teachers: Opt[]
  classrooms: Opt[]
  showClassroom: boolean
  roomTerm: string
  today: string
}) {
  const [open, setOpen] = useState(false)
  const { isPending, error, run } = useIslem()
  const [from, setFrom] = useState(today)
  const [day, setDay] = useState(String(series.day_of_week))
  const [start, setStart] = useState(formatTime(series.start_time))
  const [end, setEnd] = useState(formatTime(series.end_time))
  const [teacherId, setTeacherId] = useState(series.teacher_id ?? '')
  const [classroomId, setClassroomId] = useState(series.classroom_id ?? '')

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" size="sm" />}>
        <Clock className="size-4" />Saati değiştir
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>Haftalık saati değiştir</DialogTitle></DialogHeader>
        <div className="flex flex-col gap-4">
          {error && <Alert variant="destructive"><AlertCircle /><AlertDescription>{error}</AlertDescription></Alert>}
          <div className="grid gap-2">
            <Label htmlFor="sd-from">Geçerlilik başlangıcı</Label>
            <Input id="sd-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            <p className="text-xs text-muted-foreground">Bu tarihten sonraki planlı dersler kaldırılır, yeni saate göre yeniden üretilir.</p>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="grid gap-2">
              <Label>Gün</Label>
              <Select items={Object.fromEntries(WEEKDAYS.map((d) => [String(d.value), d.label]))} value={day} onValueChange={(v) => setDay(v ?? day)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{WEEKDAYS.map((d) => <SelectItem key={d.value} value={String(d.value)}>{d.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="sd-start">Başlangıç</Label>
              <Input id="sd-start" type="time" value={start} onChange={(e) => setStart(e.target.value)} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="sd-end">Bitiş</Label>
              <Input id="sd-end" type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label>Öğretmen</Label>
              <Select items={Object.fromEntries(teachers.map((t) => [t.id, t.name]))} value={teacherId} onValueChange={(v) => setTeacherId(v ?? '')}>
                <SelectTrigger><SelectValue placeholder="Seçin" /></SelectTrigger>
                <SelectContent>{teachers.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            {showClassroom && (
              <div className="grid gap-2">
                <Label>{roomTerm}</Label>
                <Select items={{ '': 'Seçilmedi', ...Object.fromEntries(classrooms.map((r) => [r.id, r.name])) }} value={classroomId} onValueChange={(v) => setClassroomId(v ?? '')}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">Seçilmedi</SelectItem>
                    {classrooms.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>Vazgeç</Button>
            <Button
              disabled={isPending}
              onClick={() =>
                run(
                  () => saatDegistir(tenantSlug, grupId, series.id, { from, dayOfWeek: Number(day), startTime: start, endTime: end, teacherId, classroomId }),
                  (r) => (r.conflicts ? `Saat değişti; ${r.conflicts} çakışan tarih atlandı.` : 'Saat değişti.'),
                  () => setOpen(false),
                )
              }
            >
              {isPending && <Loader2 className="size-4 animate-spin" />}Kaydet
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export function DondurDialog({ tenantSlug, grupId, enrollmentId, today }: { tenantSlug: string; grupId: string; enrollmentId: string; today: string }) {
  const [open, setOpen] = useState(false)
  const { isPending, error, run } = useIslem()
  const [from, setFrom] = useState(today)
  const [until, setUntil] = useState('')
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" size="sm" />}>
        <Snowflake className="size-4" />Dondur
      </DialogTrigger>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader><DialogTitle>Kaydı dondur</DialogTitle></DialogHeader>
        <div className="flex flex-col gap-4">
          {error && <Alert variant="destructive"><AlertCircle /><AlertDescription>{error}</AlertDescription></Alert>}
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2"><Label htmlFor="dn-from">Başlangıç</Label><Input id="dn-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
            <div className="grid gap-2"><Label htmlFor="dn-until">Bitiş</Label><Input id="dn-until" type="date" value={until} min={from} onChange={(e) => setUntil(e.target.value)} /></div>
          </div>
          <p className="text-xs text-muted-foreground">Aralıktaki planlı dersler kaldırılır; bitişten sonra dersler kendiliğinden devam eder.</p>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>Vazgeç</Button>
            <Button disabled={isPending || !until} onClick={() => run(() => kayitDondur(tenantSlug, grupId, enrollmentId, from, until), (r) => `Kayıt donduruldu; ${r.deleted ?? 0} ders kaldırıldı.`, () => setOpen(false))}>
              {isPending && <Loader2 className="size-4 animate-spin" />}Dondur
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export function DondurmaKaldir({ tenantSlug, grupId, enrollmentId }: { tenantSlug: string; grupId: string; enrollmentId: string }) {
  const { isPending, run } = useIslem()
  return (
    <Button variant="outline" size="sm" disabled={isPending} onClick={() => run(() => dondurmaKaldir(tenantSlug, grupId, enrollmentId), () => 'Dondurma kaldırıldı; dersler yeniden üretildi.')}>
      {isPending ? <Loader2 className="size-4 animate-spin" /> : <Sun className="size-4" />}Dondurmayı kaldır
    </Button>
  )
}

export function KayitBitirDialog({ tenantSlug, grupId, enrollmentId, today }: { tenantSlug: string; grupId: string; enrollmentId: string; today: string }) {
  const [open, setOpen] = useState(false)
  const { isPending, error, run } = useIslem()
  const [leftAt, setLeftAt] = useState(today)
  const [reason, setReason] = useState('')
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" size="sm" className="text-destructive" />}>
        <UserX className="size-4" />Kaydı sonlandır
      </DialogTrigger>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader><DialogTitle>Bireysel dersi sonlandır</DialogTitle></DialogHeader>
        <div className="flex flex-col gap-4">
          {error && <Alert variant="destructive"><AlertCircle /><AlertDescription>{error}</AlertDescription></Alert>}
          <div className="grid gap-2"><Label htmlFor="kb-date">Son ders tarihi</Label><Input id="kb-date" type="date" value={leftAt} onChange={(e) => setLeftAt(e.target.value)} /></div>
          <div className="grid gap-2"><Label htmlFor="kb-reason">Gerekçe</Label><Input id="kb-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Taşındı, ara verdi…" /></div>
          <p className="text-xs text-muted-foreground">Bu tarihten sonraki planlı dersler takvimden kaldırılır. Geçmiş dersler ve yoklamalar korunur.</p>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>Vazgeç</Button>
            <Button variant="destructive" disabled={isPending} onClick={() => run(() => kayitBitir(tenantSlug, grupId, enrollmentId, leftAt, reason), () => 'Kayıt sonlandırıldı.', () => setOpen(false))}>
              {isPending && <Loader2 className="size-4 animate-spin" />}Sonlandır
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export function BilgiDuzenleDialog({
  tenantSlug, grupId, name, lessonFee, standartUcret = null,
}: { tenantSlug: string; grupId: string; name: string; lessonFee: number | null; standartUcret?: number | null }) {
  const [open, setOpen] = useState(false)
  const { isPending, error, run } = useIslem()
  const [n, setN] = useState(name)
  const [fee, setFee] = useState(lessonFee === null ? '' : String(lessonFee))
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="ghost" size="icon-sm" aria-label="Düzenle" />}>
        <Pencil className="size-4" />
      </DialogTrigger>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader><DialogTitle>Bireysel dersi düzenle</DialogTitle></DialogHeader>
        <div className="flex flex-col gap-4">
          {error && <Alert variant="destructive"><AlertCircle /><AlertDescription>{error}</AlertDescription></Alert>}
          <div className="grid gap-2"><Label htmlFor="bd-name">Ad</Label><Input id="bd-name" value={n} onChange={(e) => setN(e.target.value)} /></div>
          <div className="grid gap-2"><Label htmlFor="bd-fee">Ders başı ücret</Label><Input id="bd-fee" inputMode="decimal" value={fee} onChange={(e) => setFee(e.target.value)} placeholder={standartUcret ? `Boş: standart (${formatCurrency(standartUcret)})` : 'Boş: tanımsız'} /></div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>Vazgeç</Button>
            <Button disabled={isPending} onClick={() => run(() => bireyselGuncelle(tenantSlug, grupId, n, fee), () => 'Kaydedildi.', () => setOpen(false))}>
              {isPending && <Loader2 className="size-4 animate-spin" />}Kaydet
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export function IleriUret({ tenantSlug, grupId }: { tenantSlug: string; grupId: string }) {
  const { isPending, run } = useIslem()
  return (
    <Button variant="ghost" size="sm" disabled={isPending} onClick={() => run(() => ileriUret(tenantSlug, grupId, 8), (r) => `${r.created ?? 0} ders üretildi.`)}>
      {isPending ? <Loader2 className="size-4 animate-spin" /> : <CalendarPlus className="size-4" />}8 hafta ileri üret
    </Button>
  )
}
