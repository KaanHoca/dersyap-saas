'use client'

import { useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { AlertCircle, AlertTriangle, Loader2, Search, UserPlus } from 'lucide-react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { dakikaEkle, ilkTarih, saatMetni } from '@/lib/cizelge'
import { formatCurrency, formatDate } from '@/lib/format'
import { cn } from '@/lib/utils'
import { isoWeekdayOfKey, weekdayLabel } from '@/lib/schedule'
import { bireyselOlustur, slotCakismaKontrol, type SlotCakisma } from '../bireysel/actions'
import type { SihirbazSecenekleri } from '../bireysel/bireysel-sihirbaz'

export type EklemeAyarlari = {
  secenekler: SihirbazSecenekleri
  dersSuresi: number
  varsayilanBolum: string
  varsayilanOda: string
  /** Öğrenci kaydından gelindiyse önceden seçili öğrenci. */
  ogrenciId: string | null
  yeniOgrenciHref: string | null
}

const TUR: Record<string, string> = {
  teacher: 'Öğretmen dolu',
  classroom: 'Oda dolu',
  student: 'Öğrencinin başka dersi var',
  availability: 'Öğretmen müsait değil',
  closed: 'Kurum kapalı',
  holiday: 'Tatil (ders üretilmez)',
}
const SERT = new Set(['teacher', 'classroom'])
const ODA_YOK = '__yok'

export function DersEkleDialog({
  tenantSlug,
  ogretmen,
  secim,
  ekleme,
  bugun,
  onClose,
  onDone,
}: {
  tenantSlug: string
  ogretmen: { id: string; ad: string }
  secim: { gun: number; saat: number; tarih: string | null }
  ekleme: EklemeAyarlari
  bugun: string
  onClose: () => void
  onDone: () => void
}) {
  const s = ekleme.secenekler
  const [isPending, startTransition] = useTransition()
  const [hata, setHata] = useState('')
  const [cakismalar, setCakismalar] = useState<SlotCakisma[] | null>(null)

  const [ara, setAra] = useState('')
  const [ogrenciId, setOgrenciId] = useState(ekleme.ogrenciId ?? '')
  const [bolumId, setBolumId] = useState(() =>
    s.subjects.some((b) => b.id === ekleme.varsayilanBolum)
      ? ekleme.varsayilanBolum
      : s.subjects.length === 1 ? s.subjects[0]!.id : '',
  )
  const [dakika, setDakika] = useState('0')
  const [sure, setSure] = useState(String(ekleme.dersSuresi || 45))
  const [odaId, setOdaId] = useState(() =>
    s.classrooms.some((r) => r.id === ekleme.varsayilanOda) ? ekleme.varsayilanOda : ODA_YOK,
  )
  const [ucret, setUcret] = useState('')
  const [tarih, setTarih] = useState(() =>
    secim.tarih && secim.tarih >= bugun ? secim.tarih : ilkTarih(bugun, secim.gun),
  )

  const bas = saatMetni(secim.saat, Number(dakika))
  const bit = dakikaEkle(bas, Number(sure) || 45)
  const sureler = useMemo(
    () => [...new Set([30, 40, 45, 60, 90, ekleme.dersSuresi].filter((x) => x > 0))].sort((a, b) => a - b),
    [ekleme.dersSuresi],
  )
  const ogrenciler = useMemo(() => {
    const q = ara.trim().toLocaleLowerCase('tr-TR')
    const list = q ? s.students.filter((o) => o.name.toLocaleLowerCase('tr-TR').includes(q)) : s.students
    return list.slice(0, 200)
  }, [ara, s.students])

  const sifirla = () => { setCakismalar(null); setHata('') }
  const items = (a: { id: string; name: string }[]) => Object.fromEntries(a.map((o) => [o.id, o.name]))

  function ekle() {
    if (!ogrenciId) { setHata('Öğrenci seçin.'); return }
    if (!bolumId) { setHata(`${s.subjectTerm} seçin.`); return }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tarih) || isoWeekdayOfKey(tarih) !== secim.gun) {
      setHata(`İlk ders tarihi bir ${weekdayLabel(secim.gun)} günü olmalı.`)
      return
    }
    setHata('')
    const slot = {
      dayOfWeek: secim.gun,
      startTime: bas,
      endTime: bit,
      teacherId: ogretmen.id,
      classroomId: odaId === ODA_YOK ? '' : odaId,
    }
    startTransition(async () => {
      if (cakismalar === null) {
        const k = await slotCakismaKontrol(tenantSlug, { ...slot, studentId: ogrenciId, from: tarih, weeks: 8 })
        if (k.error) { setHata(k.error); return }
        if ((k.conflicts ?? []).length > 0) { setCakismalar(k.conflicts!); return }
      }
      const r = await bireyselOlustur(tenantSlug, {
        ...slot, studentId: ogrenciId, subjectId: bolumId, startDate: tarih, endDate: '', lessonFee: s.payPerLesson ? ucret : '', name: '',
      })
      if (r.error) { setHata(r.error); return }
      toast.success('Ders çizelgeye eklendi; her hafta bu saatte tekrarlanacak.')
      onDone()
    })
  }

  const sert = (cakismalar ?? []).filter((c) => SERT.has(c.kind))

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{weekdayLabel(secim.gun)} {saatMetni(secim.saat)} · {ogretmen.ad}</DialogTitle>
          <DialogDescription>Öğrenci her hafta bu gün ve saatte bu öğretmenle derse girer.</DialogDescription>
        </DialogHeader>
        <div className="flex max-h-[65vh] flex-col gap-4 overflow-y-auto pr-1">
          {hata && <Alert variant="destructive"><AlertCircle /><AlertDescription>{hata}</AlertDescription></Alert>}

          <div className="grid gap-2">
            <div className="flex items-center justify-between">
              <Label>Öğrenci *</Label>
              {ekleme.yeniOgrenciHref && (
                <Link href={ekleme.yeniOgrenciHref} className="flex items-center gap-1 text-xs font-medium text-primary-accent hover:underline">
                  <UserPlus className="size-3.5" />Yeni öğrenci
                </Link>
              )}
            </div>
            {s.students.length > 8 && (
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
                <Input className="pl-8" placeholder="Öğrenci ara…" value={ara} onChange={(e) => setAra(e.target.value)} />
              </div>
            )}
            <Select items={items(s.students)} value={ogrenciId} onValueChange={(v) => { setOgrenciId(v ?? ''); sifirla() }}>
              <SelectTrigger><SelectValue placeholder={s.students.length ? 'Öğrenci seçin' : 'Henüz öğrenci yok'} /></SelectTrigger>
              <SelectContent>
                {ogrenciler.map((o) => <SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-2">
            <Label>{s.subjectTerm} *</Label>
            <Select items={items(s.subjects)} value={bolumId} onValueChange={(v) => setBolumId(v ?? '')}>
              <SelectTrigger><SelectValue placeholder="Seçin" /></SelectTrigger>
              <SelectContent>
                {s.subjects.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="grid gap-2">
              <Label>Başlangıç</Label>
              <Select
                items={Object.fromEntries(['0', '15', '30', '45'].map((d) => [d, saatMetni(secim.saat, Number(d))]))}
                value={dakika}
                onValueChange={(v) => { setDakika(v ?? '0'); sifirla() }}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {['0', '15', '30', '45'].map((d) => <SelectItem key={d} value={d}>{saatMetni(secim.saat, Number(d))}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>Süre</Label>
              <Select
                items={Object.fromEntries(sureler.map((d) => [String(d), `${d} dk`]))}
                value={sure}
                onValueChange={(v) => { setSure(v ?? '45'); sifirla() }}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {sureler.map((d) => <SelectItem key={d} value={String(d)}>{d} dk</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="cz-tarih">İlk ders</Label>
              <Input id="cz-tarih" type="date" value={tarih} min={bugun} onChange={(e) => { setTarih(e.target.value); sifirla() }} />
            </div>
          </div>
          <p className="-mt-2 text-xs text-muted-foreground">
            Her {weekdayLabel(secim.gun)} {bas}–{bit}
            {/^\d{4}-\d{2}-\d{2}$/.test(tarih) && `, ilk ders ${formatDate(tarih)}`}
          </p>

          {s.showClassroom && s.classrooms.length > 0 && (
            <div className="grid gap-2">
              <Label>{s.roomTerm}</Label>
              <Select
                items={{ [ODA_YOK]: 'Seçilmedi', ...items(s.classrooms) }}
                value={odaId}
                onValueChange={(v) => { setOdaId(v ?? ODA_YOK); sifirla() }}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={ODA_YOK}>Seçilmedi</SelectItem>
                  {s.classrooms.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}

          {s.payPerLesson && (
            <div className="grid gap-2">
              <Label htmlFor="cz-ucret">Ders başı ücret</Label>
              <Input
                id="cz-ucret"
                inputMode="decimal"
                value={ucret}
                onChange={(e) => setUcret(e.target.value)}
                placeholder={s.standardFee ? `Standart: ${formatCurrency(s.standardFee)}` : 'Ör. 800'}
              />
              <p className={cn('text-xs', !s.standardFee && !ucret.trim() ? 'text-amber-700 dark:text-amber-400' : 'text-muted-foreground')}>
                {s.standardFee
                  ? 'Boş bırakırsanız standart ücret uygulanır; bu derse özel ücret varsa yazın.'
                  : 'Ücret girilmezse yapılan dersler hesaba tutarsız yazılır.'}
              </p>
            </div>
          )}

          {cakismalar && cakismalar.length > 0 && (
            <Alert variant={sert.length ? 'destructive' : 'default'}>
              <AlertTriangle />
              <AlertDescription>
                <ul className="flex max-h-36 flex-col gap-0.5 overflow-y-auto">
                  {cakismalar.map((c, i) => (
                    <li key={i}>
                      <span className="tabular-nums">{formatDate(c.on_date)}</span> ·{' '}
                      <span className="font-medium">{TUR[c.kind] ?? c.kind}</span>: {c.detail}
                    </li>
                  ))}
                </ul>
                <p className="mt-1 text-xs">
                  {sert.length
                    ? 'Çakışan tarihlerde ders üretilmez. Başka bir saat seçin ya da yine de ekleyip o dersleri sonra taşıyın.'
                    : 'Uyarılar kaydı engellemez.'}
                </p>
              </AlertDescription>
            </Alert>
          )}
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onClose}>Vazgeç</Button>
          <Button onClick={ekle} disabled={isPending || !s.students.length}>
            {isPending && <Loader2 className="size-4 animate-spin" />}
            {cakismalar && cakismalar.length > 0 ? 'Yine de ekle' : 'Ekle'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
