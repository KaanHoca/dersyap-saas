'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { AlertCircle, Loader2, Pencil, Plus, Trash2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { RATE_TYPES, rateTypeLabel, rateTypeUnit } from '@/lib/payroll'
import { formatCurrency, formatDate } from '@/lib/format'
import { oranKaydet, oranSil } from './actions'

export type OranSatiri = {
  id: string
  rateType: string
  amount: number
  subjectId: string | null
  sessionMinutes: number | null
  effectiveFrom: string
}

const GENEL = '__genel__'

export function OranDialog({
  tenantSlug, staffId, staffName, rates, subjects, subjectLabel, currency,
  showRateTypes, showRules, defaultRateType, today,
}: {
  tenantSlug: string
  staffId: string
  staffName: string
  rates: OranSatiri[]
  subjects: { id: string; name: string }[]
  /** Kurum terminolojisindeki "Branş" karşılığı. */
  subjectLabel: string
  currency: string
  /** Saatlik/aylık ücret özelliği açık mı; kapalıysa yalnızca ders başı sunulur. */
  showRateTypes: boolean
  /** Branş/süre kuralları açık mı; kapalıysa yalnızca genel oran yönetilir. */
  showRules: boolean
  defaultRateType: string
  /** Sunucudan gelen bugünün tarihi (YYYY-MM-DD). */
  today: string
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')

  const rateTypes = showRateTypes ? RATE_TYPES : RATE_TYPES.filter((t) => t.value === 'per_session')
  const typeItems = Object.fromEntries(rateTypes.map((t) => [t.value, t.label]))
  const subjectItems: Record<string, string> = {
    [GENEL]: `Tüm ${subjectLabel.toLocaleLowerCase('tr-TR')} alanları`,
    ...Object.fromEntries(subjects.map((s) => [s.id, s.name])),
  }
  const subjectName = new Map(subjects.map((s) => [s.id, s.name]))

  const varsayilanTur = rateTypes.some((t) => t.value === defaultRateType) ? defaultRateType : 'per_session'
  const [editId, setEditId] = useState<string | null>(null)
  const [type, setType] = useState(varsayilanTur)
  const [amount, setAmount] = useState('')
  const [subjectId, setSubjectId] = useState(GENEL)
  const [minutes, setMinutes] = useState('')
  const [from, setFrom] = useState(today)

  function formuSifirla() {
    setEditId(null)
    setType(varsayilanTur)
    setAmount('')
    setSubjectId(GENEL)
    setMinutes('')
    setFrom(today)
    setError('')
  }

  function duzenle(r: OranSatiri) {
    setEditId(r.id)
    setType(rateTypes.some((t) => t.value === r.rateType) ? r.rateType : varsayilanTur)
    setAmount(String(r.amount))
    setSubjectId(r.subjectId ?? GENEL)
    setMinutes(r.sessionMinutes != null ? String(r.sessionMinutes) : '')
    setFrom(r.effectiveFrom)
    setError('')
  }

  function kaydet() {
    setError('')
    const dk = minutes.trim() === '' ? null : Number(minutes)
    if (dk !== null && !Number.isInteger(dk)) { setError('Süre tam sayı (dakika) olmalı.'); return }
    startTransition(async () => {
      const r = await oranKaydet(tenantSlug, {
        id: editId,
        staffId,
        rateType: type,
        amount: Number(amount) || 0,
        subjectId: subjectId === GENEL ? null : subjectId,
        sessionMinutes: dk,
        effectiveFrom: from,
      })
      if (r.error) setError(r.error)
      else { toast.success('Ücret oranı kaydedildi.'); formuSifirla(); router.refresh() }
    })
  }

  function sil(r: OranSatiri) {
    if (!window.confirm('Bu ücret oranı silinsin mi?')) return
    startTransition(async () => {
      const res = await oranSil(tenantSlug, r.id)
      if (res.error) setError(res.error)
      else {
        toast.success('Ücret oranı silindi.')
        if (editId === r.id) formuSifirla()
        router.refresh()
      }
    })
  }

  const hasRates = rates.length > 0

  return (
    <Dialog open={open} onOpenChange={(n) => { setOpen(n); formuSifirla() }}>
      <DialogTrigger render={hasRates
        ? <Button variant="ghost" size="icon-sm" aria-label="Oranları yönet" />
        : <Button variant="outline" size="sm" />}>
        {hasRates ? <Pencil className="size-4" /> : <><Plus className="size-4" />Oran tanımla</>}
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader><DialogTitle>{staffName} — ücret oranları</DialogTitle></DialogHeader>
        <div className="flex flex-col gap-4">
          {error && <Alert variant="destructive"><AlertCircle /><AlertDescription>{error}</AlertDescription></Alert>}

          {hasRates ? (
            <ul className="flex flex-col divide-y rounded-lg border">
              {rates.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-2 p-2.5 text-sm">
                  <div className="min-w-0">
                    <div className="font-medium tabular-nums">
                      {formatCurrency(r.amount, currency)}
                      <span className="text-xs font-normal text-muted-foreground"> {rateTypeUnit(r.rateType)}</span>
                      <Badge variant="outline" className="ml-2 text-[0.6rem] text-muted-foreground">{rateTypeLabel(r.rateType)}</Badge>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {showRules && (
                        <>
                          {r.subjectId ? (subjectName.get(r.subjectId) ?? subjectLabel) : 'Genel'}
                          {r.sessionMinutes != null ? ` · ${r.sessionMinutes} dk` : ''}
                          {' · '}
                        </>
                      )}
                      {formatDate(r.effectiveFrom)} tarihinden itibaren
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button type="button" variant="ghost" size="icon-sm" aria-label="Düzenle" onClick={() => duzenle(r)}>
                      <Pencil className="size-4" />
                    </Button>
                    <Button type="button" variant="ghost" size="icon-sm" aria-label="Sil" disabled={isPending} onClick={() => sil(r)}>
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Bu personel için henüz oran tanımlı değil.</p>
          )}

          <div className="flex flex-col gap-3 rounded-lg border bg-muted/20 p-3">
            <div className="text-sm font-medium">{editId ? 'Oranı düzenle' : 'Yeni oran ekle'}</div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label>Ücret türü</Label>
                <Select items={typeItems} value={type} onValueChange={(v) => setType(v ?? 'per_session')}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {rateTypes.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="amount">Tutar (₺)</Label>
                <Input id="amount" type="number" min={0} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
              </div>
              {showRules && (
                <>
                  <div className="grid gap-2">
                    <Label>{subjectLabel}</Label>
                    <Select items={subjectItems} value={subjectId} onValueChange={(v) => setSubjectId(v ?? GENEL)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value={GENEL}>{subjectItems[GENEL]}</SelectItem>
                        {subjects.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="minutes">Ders süresi (dk)</Label>
                    <Input id="minutes" type="number" min={5} max={600} step={1} placeholder="Tümü" value={minutes} onChange={(e) => setMinutes(e.target.value)} />
                  </div>
                </>
              )}
              <div className="grid gap-2">
                <Label htmlFor="from">Geçerlilik başlangıcı</Label>
                <Input id="from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              {editId && <Button type="button" variant="ghost" onClick={formuSifirla}>Vazgeç</Button>}
              <Button type="button" onClick={kaydet} disabled={isPending}>
                {isPending && <Loader2 className="size-4 animate-spin" />}{editId ? 'Güncelle' : 'Ekle'}
              </Button>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Kapat</Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}
