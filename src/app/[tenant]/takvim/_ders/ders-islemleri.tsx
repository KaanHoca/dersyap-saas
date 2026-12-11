'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import {
  AlertCircle,
  AlertTriangle,
  CalendarClock,
  CalendarPlus,
  CalendarX,
  Loader2,
  MoreHorizontal,
  MoveRight,
  Repeat2,
  Undo2,
} from 'lucide-react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { istanbulDateKey, istanbulTimeKey } from '@/lib/schedule'
import {
  cakismaKontrol,
  dersEkle,
  dersErtele,
  dersGeriAl,
  dersIptal,
  dersTasi,
  telafiPlanla,
  type Cakisma,
  type DersSonuc,
  type DersZamani,
} from './actions'

export type DersOzeti = {
  id: string
  starts_at: string
  ends_at: string
  status: string
  teacher_id: string | null
  classroom_id: string | null
  class_group_id: string
}

export type DersSecenekleri = {
  teachers: { id: string; name: string }[]
  classrooms: { id: string; name: string }[]
  /** academics.teacher_assignment / academics.classrooms */
  showTeacher: boolean
  showClassroom: boolean
  /** scheduling.cancellation / scheduling.makeup */
  cancellation: boolean
  makeup: boolean
  roomTerm: string
}

const PARTY_LABEL: Record<string, string> = {
  student: 'Öğrenci',
  teacher: 'Öğretmen',
  institution: 'Kurum',
}

const KIND_LABEL: Record<string, string> = {
  teacher: 'Öğretmen dolu',
  classroom: 'Oda dolu',
  student: 'Öğrencinin başka dersi var',
  availability: 'Öğretmen müsait değil',
  closed: 'Kurum kapalı',
  holiday: 'Tatil',
}

/** Öğretmen/oda çakışması kesin engeldir (veritabanı reddeder); diğerleri uyarı. */
const HARD = new Set(['teacher', 'classroom'])

type ZamanModu = 'tasi' | 'telafi' | 'ertele' | 'ekle'

const MODE_TITLE: Record<ZamanModu, string> = {
  tasi: 'Dersi taşı',
  telafi: 'Telafi dersi planla',
  ertele: 'Dersi ertele',
  ekle: 'Tek seferlik ders ekle',
}

/**
 * Tarih/saat seçen ortak dialog: taşıma, telafi, erteleme ve ek ders.
 * Kaydetmeden önce çakışmaları gösterir; öğretmen/oda çakışmasında kaydı
 * engeller, öğrenci/müsaitlik/tatil uyarısında onay ister.
 */
export function DersZamanDialog({
  tenantSlug,
  mode,
  open,
  onOpenChange,
  ders,
  classGroupId,
  secenekler,
  defaultMinutes = 45,
}: {
  tenantSlug: string
  mode: ZamanModu
  open: boolean
  onOpenChange: (open: boolean) => void
  /** taşı/telafi/ertele için kaynak ders */
  ders?: DersOzeti
  /** ek ders için grup */
  classGroupId?: string
  secenekler: DersSecenekleri
  defaultMinutes?: number
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')
  const [conflicts, setConflicts] = useState<Cakisma[] | null>(null)

  const startKey = ders ? istanbulTimeKey(ders.starts_at) : '17:00'
  const endKey = ders
    ? istanbulTimeKey(ders.ends_at)
    : (() => {
        const [h, m] = startKey.split(':').map(Number)
        const t = h! * 60 + m! + defaultMinutes
        return `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
      })()

  const [date, setDate] = useState(ders ? istanbulDateKey(ders.starts_at) : istanbulDateKey(new Date()))
  const [startTime, setStartTime] = useState(startKey)
  const [endTime, setEndTime] = useState(endKey)
  const [teacherId, setTeacherId] = useState(ders?.teacher_id ?? '')
  const [classroomId, setClassroomId] = useState(ders?.classroom_id ?? '')
  const [party, setParty] = useState('student')
  const [reason, setReason] = useState('')
  const [topic, setTopic] = useState('')

  const groupId = ders?.class_group_id ?? classGroupId ?? null

  function reset() {
    setError('')
    setConflicts(null)
  }

  function zaman(): DersZamani {
    return { date, startTime, endTime, teacherId, classroomId }
  }

  async function kaydet(): Promise<DersSonuc> {
    const z = zaman()
    if (mode === 'tasi' && ders) return dersTasi(tenantSlug, ders.id, z)
    if (mode === 'telafi' && ders) return telafiPlanla(tenantSlug, ders.id, z)
    if (mode === 'ertele' && ders) return dersErtele(tenantSlug, ders.id, party, z, reason)
    if (mode === 'ekle' && groupId) return dersEkle(tenantSlug, groupId, z, topic)
    return { error: 'Eksik bilgi.' }
  }

  function submit(confirmed: boolean) {
    setError('')
    startTransition(async () => {
      if (!confirmed) {
        const c = await cakismaKontrol(tenantSlug, {
          ...zaman(),
          classGroupId: groupId,
          // Taşımada ve ertelemede kaynak dersin kendisi çakışma sayılmaz
          // (taşınıyor ya da iptal edilecek).
          excludeSessionId: mode === 'tasi' || mode === 'ertele' ? ders?.id : null,
        })
        if (c.error) { setError(c.error); return }
        const list = c.conflicts ?? []
        if (list.length > 0) { setConflicts(list); return }
      }
      const r = await kaydet()
      if (r.error) { setError(r.error); return }
      toast.success(
        mode === 'tasi' ? 'Ders taşındı.' : mode === 'telafi' ? 'Telafi dersi planlandı.' : mode === 'ertele' ? 'Ders ertelendi.' : 'Ders eklendi.',
      )
      onOpenChange(false)
      reset()
      router.refresh()
    })
  }

  const hard = (conflicts ?? []).some((c) => HARD.has(c.kind))
  const optMap = (a: { id: string; name: string }[], empty: string) => ({ '': empty, ...Object.fromEntries(a.map((o) => [o.id, o.name])) })

  return (
    <Dialog open={open} onOpenChange={(n) => { onOpenChange(n); if (!n) reset() }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>{MODE_TITLE[mode]}</DialogTitle></DialogHeader>
        <div className="flex flex-col gap-4">
          {error && <Alert variant="destructive"><AlertCircle /><AlertDescription>{error}</AlertDescription></Alert>}

          {mode === 'ertele' && (
            <div className="grid gap-2">
              <Label>Erteleyen</Label>
              <Select items={PARTY_LABEL} value={party} onValueChange={(v) => setParty(v ?? 'student')}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(PARTY_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="grid gap-2">
            <Label htmlFor="dz-date">{mode === 'tasi' ? 'Yeni tarih' : 'Tarih'} *</Label>
            <Input id="dz-date" type="date" value={date} onChange={(e) => { setDate(e.target.value); reset() }} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="dz-start">Başlangıç *</Label>
              <Input id="dz-start" type="time" value={startTime} onChange={(e) => { setStartTime(e.target.value); reset() }} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="dz-end">Bitiş *</Label>
              <Input id="dz-end" type="time" value={endTime} onChange={(e) => { setEndTime(e.target.value); reset() }} />
            </div>
          </div>

          {(secenekler.showTeacher || secenekler.showClassroom) && (
            <div className="grid grid-cols-2 gap-3">
              {secenekler.showTeacher && (
                <div className="grid gap-2">
                  <Label>Öğretmen</Label>
                  <Select items={optMap(secenekler.teachers, 'Değiştirme')} value={teacherId} onValueChange={(v) => { setTeacherId(v ?? ''); reset() }}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">Değiştirme</SelectItem>
                      {secenekler.teachers.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              )}
              {secenekler.showClassroom && (
                <div className="grid gap-2">
                  <Label>{secenekler.roomTerm}</Label>
                  <Select items={optMap(secenekler.classrooms, 'Değiştirme')} value={classroomId} onValueChange={(v) => { setClassroomId(v ?? ''); reset() }}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">Değiştirme</SelectItem>
                      {secenekler.classrooms.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          )}

          {mode === 'ertele' && (
            <div className="grid gap-2">
              <Label htmlFor="dz-reason">Gerekçe</Label>
              <Input id="dz-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ertelendi" />
            </div>
          )}
          {mode === 'ekle' && (
            <div className="grid gap-2">
              <Label htmlFor="dz-topic">Konu</Label>
              <Input id="dz-topic" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Ek ders, sınav provası…" />
            </div>
          )}

          {conflicts && conflicts.length > 0 && (
            <Alert variant={hard ? 'destructive' : 'default'}>
              <AlertTriangle />
              <AlertDescription>
                <ul className="flex flex-col gap-0.5">
                  {conflicts.map((c, i) => (
                    <li key={i}><span className="font-medium">{KIND_LABEL[c.kind] ?? c.kind}:</span> {c.detail}</li>
                  ))}
                </ul>
                {hard && <p className="mt-1 text-xs">Başka bir saat, öğretmen ya da oda seçin.</p>}
              </AlertDescription>
            </Alert>
          )}

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Vazgeç</Button>
            {conflicts && conflicts.length > 0 && !hard ? (
              <Button onClick={() => submit(true)} disabled={isPending}>
                {isPending && <Loader2 className="size-4 animate-spin" />}Yine de kaydet
              </Button>
            ) : (
              <Button onClick={() => submit(false)} disabled={isPending || hard}>
                {isPending && <Loader2 className="size-4 animate-spin" />}Kaydet
              </Button>
            )}
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}

/** Dersi iptal eder: iptal eden taraf + gerekçe. Geç iptali veritabanı belirler. */
export function DersIptalDialog({
  tenantSlug,
  sessionId,
  open,
  onOpenChange,
  cancellation,
}: {
  tenantSlug: string
  sessionId: string
  open: boolean
  onOpenChange: (open: boolean) => void
  cancellation: boolean
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [party, setParty] = useState('student')
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')

  function iptal() {
    setError('')
    startTransition(async () => {
      const r = await dersIptal(tenantSlug, sessionId, party, reason)
      if (r.error) { setError(r.error); return }
      toast.success(r.lateCancel ? 'Ders iptal edildi (geç iptal).' : 'Ders iptal edildi.')
      onOpenChange(false)
      setReason('')
      router.refresh()
    })
  }

  return (
    <Dialog open={open} onOpenChange={(n) => { onOpenChange(n); setError('') }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>Dersi iptal et</DialogTitle></DialogHeader>
        <div className="flex flex-col gap-4">
          {error && <Alert variant="destructive"><AlertCircle /><AlertDescription>{error}</AlertDescription></Alert>}
          {cancellation && (
            <div className="grid gap-2">
              <Label>İptal eden</Label>
              <Select items={PARTY_LABEL} value={party} onValueChange={(v) => setParty(v ?? 'student')}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(PARTY_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Öğrenci son anda iptal ederse geç iptal sayılır; telafi hakkı ve paket düşümü kurum ayarına göre işler.
              </p>
            </div>
          )}
          <div className="grid gap-2">
            <Label htmlFor="ip-reason">Gerekçe</Label>
            <Textarea id="ip-reason" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Hastalık, resmi tatil…" />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Vazgeç</Button>
            <Button variant="destructive" onClick={iptal} disabled={isPending}>
              {isPending && <Loader2 className="size-4 animate-spin" />}İptal et
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}

/**
 * Bir dersin işlem menüsü. Planlı derste: taşı, ertele, iptal et.
 * İptal edilmiş derste: telafi planla, iptali geri al.
 */
export function DersIslemMenusu({
  tenantSlug,
  ders,
  secenekler,
  size = 'icon-sm',
}: {
  tenantSlug: string
  ders: DersOzeti
  secenekler: DersSecenekleri
  size?: 'icon-sm' | 'sm'
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [dialog, setDialog] = useState<null | 'tasi' | 'ertele' | 'telafi' | 'iptal'>(null)

  const scheduled = ders.status === 'scheduled'
  const cancelled = ders.status === 'cancelled'
  if (!scheduled && !cancelled) return null

  function geriAl() {
    startTransition(async () => {
      const r = await dersGeriAl(tenantSlug, ders.id)
      if (r.error) toast.error(r.error)
      else { toast.success('İptal geri alındı.'); router.refresh() }
    })
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            size === 'sm'
              ? <Button variant="outline" size="sm" disabled={isPending} />
              : <Button variant="ghost" size="icon-sm" aria-label="Ders işlemleri" disabled={isPending} />
          }
        >
          {isPending ? <Loader2 className="size-4 animate-spin" /> : <MoreHorizontal className="size-4" />}
          {size === 'sm' && 'İşlemler'}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {scheduled && (
            <>
              <DropdownMenuItem onClick={() => setDialog('tasi')}><MoveRight className="size-4" />Taşı / değiştir</DropdownMenuItem>
              {secenekler.makeup && (
                <DropdownMenuItem onClick={() => setDialog('ertele')}><CalendarClock className="size-4" />Ertele</DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => setDialog('iptal')} className="text-destructive">
                <CalendarX className="size-4" />İptal et
              </DropdownMenuItem>
            </>
          )}
          {cancelled && (
            <>
              {secenekler.makeup && (
                <DropdownMenuItem onClick={() => setDialog('telafi')}><Repeat2 className="size-4" />Telafi planla</DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={geriAl}><Undo2 className="size-4" />İptali geri al</DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {(dialog === 'tasi' || dialog === 'ertele' || dialog === 'telafi') && (
        <DersZamanDialog
          tenantSlug={tenantSlug}
          mode={dialog}
          open
          onOpenChange={(n) => !n && setDialog(null)}
          ders={ders}
          secenekler={secenekler}
        />
      )}
      {dialog === 'iptal' && (
        <DersIptalDialog
          tenantSlug={tenantSlug}
          sessionId={ders.id}
          open
          onOpenChange={(n) => !n && setDialog(null)}
          cancellation={secenekler.cancellation}
        />
      )}
    </>
  )
}

/** Gruba / bireysel derse tek seferlik ders ekleme butonu. */
export function DersEkleButonu({
  tenantSlug,
  classGroupId,
  secenekler,
  defaultMinutes,
}: {
  tenantSlug: string
  classGroupId: string
  secenekler: DersSecenekleri
  defaultMinutes?: number
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <CalendarPlus className="size-4" />Ek ders
      </Button>
      {open && (
        <DersZamanDialog
          tenantSlug={tenantSlug}
          mode="ekle"
          open
          onOpenChange={setOpen}
          classGroupId={classGroupId}
          secenekler={secenekler}
          defaultMinutes={defaultMinutes}
        />
      )}
    </>
  )
}

/** Telafi planla butonu (telafi bekleyenler listesi için). */
export function TelafiButonu({
  tenantSlug,
  ders,
  secenekler,
}: {
  tenantSlug: string
  ders: DersOzeti
  secenekler: DersSecenekleri
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <Repeat2 className="size-4" />Telafi planla
      </Button>
      {open && (
        <DersZamanDialog tenantSlug={tenantSlug} mode="telafi" open onOpenChange={setOpen} ders={ders} secenekler={secenekler} />
      )}
    </>
  )
}
