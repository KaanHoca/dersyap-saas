'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { AlertCircle, Loader2, ShoppingCart } from 'lucide-react'

import { ogrenciDersleri, paketSat, type OgrenciDersi, type PaketFormState } from './actions'
import type { PaketSablonu } from './sablon-dialog'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { addDaysToKey } from '@/lib/schedule'

const TUM = 'all'
const YOK = 'none'

export function PaketSatDialog({
  tenantSlug, students, templates, today, defaultValidityDays, showExpiry, canContract, discounts, installments, currency,
}: {
  tenantSlug: string
  students: { id: string; full_name: string }[]
  /** Yalnızca aktif şablonlar. */
  templates: PaketSablonu[]
  today: string
  /** 0 = süresiz */
  defaultValidityDays: number
  showExpiry: boolean
  /** Finans modülü açık ve finance.contract.manage izni var. */
  canContract: boolean
  discounts: boolean
  installments: boolean
  currency: string
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [state, setState] = useState<PaketFormState>({})

  const [studentId, setStudentId] = useState('')
  const [dersler, setDersler] = useState<OgrenciDersi[]>([])
  const [yukleniyor, setYukleniyor] = useState(false)
  const [groupId, setGroupId] = useState(TUM)
  const [templateId, setTemplateId] = useState(YOK)
  const [name, setName] = useState('')
  const [lessonCount, setLessonCount] = useState('8')
  const [price, setPrice] = useState('')
  const [startsOn, setStartsOn] = useState(today)
  const [expiresOn, setExpiresOn] = useState('')
  const [contract, setContract] = useState(false)

  const gecerlilikGunu = (tarih: string, gun: number | null | undefined) => {
    const g = gun ?? defaultValidityDays
    return showExpiry && g > 0 && tarih ? addDaysToKey(tarih, g) : ''
  }

  function reset() {
    setState({}); setStudentId(''); setDersler([]); setGroupId(TUM); setTemplateId(YOK)
    setName(''); setLessonCount('8'); setPrice(''); setStartsOn(today)
    setExpiresOn(gecerlilikGunu(today, null)); setContract(false)
  }

  function ogrenciSec(id: string) {
    setStudentId(id); setGroupId(TUM); setDersler([])
    if (!id) return
    setYukleniyor(true)
    ogrenciDersleri(tenantSlug, id).then((r) => {
      setDersler(r.dersler)
      setYukleniyor(false)
    })
  }

  function sablonSec(id: string) {
    setTemplateId(id)
    const t = templates.find((x) => x.id === id)
    if (!t) return
    setName(t.name)
    setLessonCount(String(t.lesson_count))
    setPrice(String(t.price))
    setExpiresOn(gecerlilikGunu(startsOn, t.validity_days))
  }

  function baslangicDegisti(v: string) {
    setStartsOn(v)
    const t = templates.find((x) => x.id === templateId)
    setExpiresOn(gecerlilikGunu(v, t?.validity_days))
  }

  function onSubmit(fd: FormData) {
    startTransition(async () => {
      const r = await paketSat(tenantSlug, state, fd)
      if (r.success) {
        setOpen(false)
        if (r.contractId) {
          toast.success('Paket satıldı, ücret sözleşmesi açıldı.', {
            action: { label: 'Sözleşmeyi aç', onClick: () => router.push(`/${tenantSlug}/sozlesmeler/${r.contractId}`) },
          })
        } else toast.success('Paket satıldı.')
        router.refresh()
      } else setState(r)
    })
  }

  const err = (n: string) =>
    state.fieldErrors?.[n] ? <p className="text-xs text-destructive">{state.fieldErrors[n]}</p> : null

  const studentItems = Object.fromEntries(students.map((s) => [s.id, s.full_name]))
  const groupItems: Record<string, string> = { [TUM]: 'Tüm dersler', ...Object.fromEntries(dersler.map((d) => [d.id, d.name])) }
  const templateItems: Record<string, string> = { [YOK]: 'Şablonsuz (elle gir)', ...Object.fromEntries(templates.map((t) => [t.id, t.name])) }

  return (
    <Dialog open={open} onOpenChange={(n) => { setOpen(n); if (n) reset() }}>
      <DialogTrigger render={<Button />}>
        <ShoppingCart className="size-4" />
        Paket sat
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Paket sat</DialogTitle></DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); onSubmit(new FormData(e.currentTarget)) }} className="flex flex-col gap-4">
          {state.error && <Alert variant="destructive"><AlertCircle /><AlertDescription>{state.error}</AlertDescription></Alert>}

          <div className="grid gap-2">
            <Label>Öğrenci *</Label>
            <input type="hidden" name="studentId" value={studentId} />
            <Select items={studentItems} value={studentId} onValueChange={(v) => ogrenciSec(v ?? '')}>
              <SelectTrigger><SelectValue placeholder="Öğrenci seçin" /></SelectTrigger>
              <SelectContent>
                {students.map((s) => <SelectItem key={s.id} value={s.id}>{s.full_name}</SelectItem>)}
              </SelectContent>
            </Select>
            {err('studentId')}
          </div>

          <div className="grid gap-2">
            <Label>Bağlı ders</Label>
            <input type="hidden" name="classGroupId" value={groupId === TUM ? '' : groupId} />
            <Select items={groupItems} value={groupId} onValueChange={(v) => setGroupId(v ?? TUM)} disabled={!studentId || yukleniyor}>
              <SelectTrigger><SelectValue placeholder="Tüm dersler" /></SelectTrigger>
              <SelectContent>
                <SelectItem value={TUM}>Tüm dersler</SelectItem>
                {dersler.map((d) => (
                  <SelectItem key={d.id} value={d.id}>{d.name}{d.type === 'private' ? ' (bireysel)' : ''}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              {yukleniyor ? 'Dersler yükleniyor…' : 'Seçilmezse hak, öğrencinin tüm derslerinden düşer.'}
            </p>
          </div>

          {templates.length > 0 && (
            <div className="grid gap-2">
              <Label>Şablon</Label>
              <input type="hidden" name="templateId" value={templateId === YOK ? '' : templateId} />
              <Select items={templateItems} value={templateId} onValueChange={(v) => sablonSec(v ?? YOK)}>
                <SelectTrigger><SelectValue placeholder="Şablonsuz (elle gir)" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={YOK}>Şablonsuz (elle gir)</SelectItem>
                  {templates.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="grid gap-2">
            <Label htmlFor="p-name">Paket adı *</Label>
            <Input id="p-name" name="name" value={name} onChange={(e) => setName(e.target.value)} required />
            {err('name')}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="p-count">Ders sayısı *</Label>
              <Input id="p-count" name="lessonCount" type="number" min={1} max={500} value={lessonCount} onChange={(e) => setLessonCount(e.target.value)} required />
              {err('lessonCount')}
            </div>
            <div className="grid gap-2">
              <Label htmlFor="p-price">Fiyat ({currency}) *</Label>
              <Input id="p-price" name="price" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} required />
              {err('price')}
            </div>
          </div>

          <div className={showExpiry ? 'grid grid-cols-2 gap-3' : 'grid gap-3'}>
            <div className="grid gap-2">
              <Label htmlFor="p-start">Başlangıç *</Label>
              <Input id="p-start" name="startsOn" type="date" value={startsOn} onChange={(e) => baslangicDegisti(e.target.value)} required />
              {err('startsOn')}
            </div>
            {showExpiry && (
              <div className="grid gap-2">
                <Label htmlFor="p-end">Son kullanma</Label>
                <Input id="p-end" name="expiresOn" type="date" value={expiresOn} onChange={(e) => setExpiresOn(e.target.value)} />
                {err('expiresOn')}
              </div>
            )}
          </div>

          {canContract && (
            <div className="flex flex-col gap-3 rounded-lg p-3 shadow-xs">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <Label htmlFor="p-contract">Ücret sözleşmesi oluştur</Label>
                  <p className="text-xs text-muted-foreground">Paket fiyatı için sözleşme ve taksit planı açılır.</p>
                </div>
                <input type="hidden" name="createContract" value={contract ? 'on' : ''} />
                <Switch id="p-contract" checked={contract} onCheckedChange={setContract} />
              </div>
              {contract && (
                <div className="grid grid-cols-2 gap-3">
                  {discounts && (
                    <div className="grid gap-2">
                      <Label htmlFor="p-discount">İndirim ({currency})</Label>
                      <Input id="p-discount" name="discountAmount" inputMode="decimal" />
                      {err('discountAmount')}
                    </div>
                  )}
                  {installments && (
                    <div className="grid gap-2">
                      <Label htmlFor="p-inst">Taksit sayısı</Label>
                      <Input id="p-inst" name="installmentCount" type="number" min={1} max={60} defaultValue={1} />
                      {err('installmentCount')}
                    </div>
                  )}
                  <div className="grid gap-2">
                    <Label htmlFor="p-due">{installments ? 'İlk vade *' : 'Vade *'}</Label>
                    <Input id="p-due" name="firstDueDate" type="date" defaultValue={today} required />
                    {err('firstDueDate')}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="grid gap-2">
            <Label htmlFor="p-notes">Not</Label>
            <Textarea id="p-notes" name="notes" rows={2} />
          </div>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>İptal</Button>
            <Button type="submit" disabled={isPending || !studentId}>
              {isPending && <Loader2 className="size-4 animate-spin" />}Sat
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
