'use client'

import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { AlertCircle, AlertTriangle, ArrowRight, Loader2 } from 'lucide-react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { dakikaEkle, ilkTarih, saatMetni, type CizelgeDersi } from '@/lib/cizelge'
import { formatDate } from '@/lib/format'
import { weekdayLabel } from '@/lib/schedule'
import { saatDegistir, slotCakismaKontrol, type SlotCakisma } from '../bireysel/actions'
import type { SihirbazSecenekleri } from '../bireysel/bireysel-sihirbaz'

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

const dakikaOf = (t: string) => Number(t.slice(3, 5)) || 0
const dk = (t: string) => Number(t.slice(0, 2)) * 60 + dakikaOf(t)

/**
 * Sürüklenen bireysel dersin haftalık saatini kalıcı değiştirir: eski kural
 * seçilen tarihten önceki güne kadar geçerli kalır, o tarihten itibaren yeni
 * saatte dersler üretilir. Yapılmış/yoklaması alınmış derslere dokunulmaz.
 */
export function TasimaDialog({
  tenantSlug,
  ders,
  hedef,
  ogretmenId,
  secenekler,
  bugun,
  onClose,
  onDone,
}: {
  tenantSlug: string
  ders: CizelgeDersi & { tasi: NonNullable<CizelgeDersi['tasi']> }
  hedef: { gun: number; saat: number }
  ogretmenId: string
  secenekler: SihirbazSecenekleri
  bugun: string
  onClose: () => void
  onDone: () => void
}) {
  const t = ders.tasi
  const sure = Math.max(dk(ders.bit) - dk(ders.bas), 15)
  const [isPending, startTransition] = useTransition()
  const [hata, setHata] = useState('')
  const [cakismalar, setCakismalar] = useState<SlotCakisma[] | null>(null)
  const [dakika, setDakika] = useState(String(dakikaOf(ders.bas)))
  const [odaId, setOdaId] = useState(t.odaId && secenekler.classrooms.some((r) => r.id === t.odaId) ? t.odaId : ODA_YOK)
  // Değişiklik varsayılan olarak bugünden (ders ileride başlıyorsa o günden)
  // geçerli: eski saatteki gelecek dersler hemen kalkar, yeni saatte dersler
  // bu tarihten sonraki ilk uygun günden başlar. (Yeni günün ilk tarihi
  // seçilirse aradaki eski ders kalıyor ve kopya gibi görünüyordu.)
  const [tarih, setTarih] = useState(() => (t.baslangic > bugun ? t.baslangic : bugun))

  const bas = saatMetni(hedef.saat, Number(dakika))
  const bit = dakikaEkle(bas, sure)
  const dakikalar = [...new Set(['0', '15', '30', '45', dakika])].sort((a, b) => Number(a) - Number(b))
  const sifirla = () => { setCakismalar(null); setHata('') }

  function tasi() {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tarih) || tarih < bugun) { setHata('Geçerlilik tarihi bugün ya da sonrası olmalı.'); return }
    if (tarih < t.baslangic) { setHata(`Bu ders ${formatDate(t.baslangic)} tarihinde başlıyor; değişiklik daha önce başlayamaz.`); return }
    setHata('')
    const slot = { dayOfWeek: hedef.gun, startTime: bas, endTime: bit, teacherId: ogretmenId, classroomId: odaId === ODA_YOK ? '' : odaId }
    // Aynı gün, eski saatle örtüşen bir saate kaydırmada ön kontrol dersin kendisini
    // çakışma sayar; o durumda yalnız sonuçtaki çakışma sayısı bildirilir.
    const kendisiyleOrtusur = hedef.gun === ders.gun && dk(bas) < dk(ders.bit) && dk(bit) > dk(ders.bas)
    startTransition(async () => {
      if (cakismalar === null && !kendisiyleOrtusur) {
        const k = await slotCakismaKontrol(tenantSlug, { ...slot, studentId: t.ogrenciId, from: tarih, weeks: 8 })
        if (k.error) { setHata(k.error); return }
        if ((k.conflicts ?? []).length > 0) { setCakismalar(k.conflicts!); return }
      }
      const r = await saatDegistir(tenantSlug, t.grupId, t.seriId, { ...slot, from: tarih })
      if (r.error) { setHata(r.error); return }
      if (r.conflicts) toast.warning(`Saat değişti; ${r.conflicts} tarihte çakışma olduğu için ders üretilmedi.`)
      else toast.success(`${ders.baslik}: her ${weekdayLabel(hedef.gun)} ${bas}, ${formatDate(tarih)} itibarıyla.`)
      onDone()
    })
  }

  const sert = (cakismalar ?? []).filter((c) => SERT.has(c.kind))

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Ders saatini değiştir</DialogTitle>
          <DialogDescription>{ders.baslik}{ders.bolum ? ` · ${ders.bolum}` : ''}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-center gap-3 rounded-lg border bg-muted/40 p-3 text-sm">
            <div className="text-center">
              <div className="text-muted-foreground line-through">{weekdayLabel(ders.gun)}</div>
              <div className="tabular-nums text-muted-foreground line-through">{ders.bas}–{ders.bit}</div>
            </div>
            <ArrowRight className="size-4 text-muted-foreground" />
            <div className="text-center">
              <div className="font-medium">{weekdayLabel(hedef.gun)}</div>
              <div className="font-medium tabular-nums">{bas}–{bit}</div>
            </div>
          </div>

          {hata && <Alert variant="destructive"><AlertCircle /><AlertDescription>{hata}</AlertDescription></Alert>}

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label>Başlangıç</Label>
              <Select
                items={Object.fromEntries(dakikalar.map((d) => [d, saatMetni(hedef.saat, Number(d))]))}
                value={dakika}
                onValueChange={(v) => { setDakika(v ?? '0'); sifirla() }}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {dakikalar.map((d) => <SelectItem key={d} value={d}>{saatMetni(hedef.saat, Number(d))}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="tasi-tarih">Değişiklik tarihi</Label>
              <Input id="tasi-tarih" type="date" value={tarih} min={bugun} onChange={(e) => { setTarih(e.target.value); sifirla() }} />
            </div>
          </div>
          <p className="-mt-2 text-xs text-muted-foreground">
            {/^\d{4}-\d{2}-\d{2}$/.test(tarih) && (
              <>Yeni saatte ilk ders: <span className="font-medium text-foreground">{formatDate(ilkTarih(tarih, hedef.gun))}</span>. </>
            )}
            Eski saatteki bu tarihten sonraki dersler kalkar; yapılmış ya da yoklaması alınmış derslere dokunulmaz.
          </p>

          {secenekler.showClassroom && secenekler.classrooms.length > 0 && (
            <div className="grid gap-2">
              <Label>{secenekler.roomTerm}</Label>
              <Select
                items={{ [ODA_YOK]: 'Seçilmedi', ...Object.fromEntries(secenekler.classrooms.map((r) => [r.id, r.name])) }}
                value={odaId}
                onValueChange={(v) => { setOdaId(v ?? ODA_YOK); sifirla() }}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={ODA_YOK}>Seçilmedi</SelectItem>
                  {secenekler.classrooms.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
                </SelectContent>
              </Select>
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
                    ? 'Çakışan tarihlerde ders üretilmez. Başka bir saat seçin ya da yine de taşıyıp o dersleri sonra düzenleyin.'
                    : 'Uyarılar taşımayı engellemez.'}
                </p>
              </AlertDescription>
            </Alert>
          )}
        </div>

        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onClose}>Vazgeç</Button>
          <Button onClick={tasi} disabled={isPending}>
            {isPending && <Loader2 className="size-4 animate-spin" />}
            {cakismalar && cakismalar.length > 0 ? 'Yine de taşı' : 'Saati değiştir'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
