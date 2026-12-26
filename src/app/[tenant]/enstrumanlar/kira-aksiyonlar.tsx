'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { AlertCircle, KeyRound, Loader2, Power, PowerOff, Undo2 } from 'lucide-react'

import { enstrumanAktifligi, iadeAl, kirala } from './actions'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'

function sayiyaCevir(v: string): number | null {
  if (v.trim() === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : Number.NaN
}

/** Enstrümanı bir öğrenciye kiralar (rent_instrument). */
export function KiralaDialog({ tenantSlug, instrument, bugun, students, showDeposit, showBilling }: {
  tenantSlug: string
  instrument: { id: string; name: string; monthly_fee: number | null; deposit_amount: number | null }
  /** İstanbul bugünü (YYYY-MM-DD), sunucudan. */
  bugun: string
  students: { id: string; full_name: string }[]
  showDeposit: boolean
  showBilling: boolean
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [studentId, setStudentId] = useState('')
  const [startsOn, setStartsOn] = useState(bugun)
  const [months, setMonths] = useState('')
  const [fee, setFee] = useState(instrument.monthly_fee?.toString() ?? '')
  const [deposit, setDeposit] = useState(instrument.deposit_amount?.toString() ?? '')
  const [contract, setContract] = useState(false)
  const [error, setError] = useState('')

  const items = Object.fromEntries(students.map((s) => [s.id, s.full_name]))

  function ver() {
    if (!studentId) { setError('Öğrenci seçin.'); return }
    const ay = sayiyaCevir(months)
    const ucret = sayiyaCevir(fee)
    const depozito = sayiyaCevir(deposit)
    if ([ay, ucret, depozito].some((n) => Number.isNaN(n))) { setError('Sayı alanlarını kontrol edin.'); return }
    startTransition(async () => {
      const r = await kirala(tenantSlug, {
        instrumentId: instrument.id,
        studentId,
        startsOn,
        months: ay,
        monthlyFee: ucret,
        depositAmount: depozito,
        createContract: contract,
      })
      if (r.error) setError(r.error)
      else { setOpen(false); setStudentId(''); toast.success('Enstrüman kiralandı.'); router.refresh() }
    })
  }

  return (
    <Dialog open={open} onOpenChange={(n) => { setOpen(n); setError('') }}>
      <DialogTrigger render={<Button variant="outline" size="sm" />}>
        <KeyRound className="size-4" />Kirala
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>{instrument.name} kirala</DialogTitle></DialogHeader>
        <div className="flex flex-col gap-4">
          {error && <Alert variant="destructive"><AlertCircle /><AlertDescription>{error}</AlertDescription></Alert>}
          <div className="grid gap-2">
            <Label>Öğrenci *</Label>
            <Select items={items} value={studentId} onValueChange={(v) => setStudentId(v ?? '')}>
              <SelectTrigger><SelectValue placeholder="Öğrenci seçin" /></SelectTrigger>
              <SelectContent>
                {students.map((s) => <SelectItem key={s.id} value={s.id}>{s.full_name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="k-start">Başlangıç *</Label>
              <Input id="k-start" type="date" value={startsOn} onChange={(e) => setStartsOn(e.target.value)} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="k-months">Ay sayısı</Label>
              <Input id="k-months" type="number" min={1} max={60} value={months} onChange={(e) => setMonths(e.target.value)} />
            </div>
          </div>
          <div className={showDeposit ? 'grid grid-cols-2 gap-3' : 'grid gap-3'}>
            <div className="grid gap-2">
              <Label htmlFor="k-fee">Aylık bedel (₺)</Label>
              <Input id="k-fee" type="number" min={0} step="0.01" value={fee} onChange={(e) => setFee(e.target.value)} />
            </div>
            {showDeposit && (
              <div className="grid gap-2">
                <Label htmlFor="k-deposit">Depozito (₺)</Label>
                <Input id="k-deposit" type="number" min={0} step="0.01" value={deposit} onChange={(e) => setDeposit(e.target.value)} />
              </div>
            )}
          </div>
          {showBilling && (
            <div className="flex items-start justify-between gap-3 rounded-lg p-3 shadow-xs">
              <div className="grid gap-0.5">
                <Label htmlFor="k-contract">Kira sözleşmesi oluştur</Label>
                <p className="text-xs text-muted-foreground">
                  Aylık bedel × ay sayısı kadar ücret sözleşmesi ve taksitler açılır. Ay sayısı gerekir.
                </p>
              </div>
              <Switch id="k-contract" checked={contract} onCheckedChange={setContract} />
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>İptal</Button>
            <Button onClick={ver} disabled={isPending}>
              {isPending && <Loader2 className="size-4 animate-spin" />}Kirala
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}

/** Kiradaki enstrümanı iade alır; depozito iade edildi işaretlenebilir. */
export function IadeDialog({ tenantSlug, kiraId, ogrenci, depozito, showDeposit }: {
  tenantSlug: string
  kiraId: string
  ogrenci: string
  depozito: string | null
  showDeposit: boolean
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [depozitoIade, setDepozitoIade] = useState(false)
  const [error, setError] = useState('')

  function al() {
    startTransition(async () => {
      const r = await iadeAl(tenantSlug, kiraId, depozitoIade)
      if (r.error) setError(r.error)
      else { setOpen(false); toast.success('İade alındı.'); router.refresh() }
    })
  }

  return (
    <Dialog open={open} onOpenChange={(n) => { setOpen(n); setError('') }}>
      <DialogTrigger render={<Button variant="outline" size="sm" />}>
        <Undo2 className="size-4" />İade al
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>İade al</DialogTitle></DialogHeader>
        <div className="flex flex-col gap-4">
          {error && <Alert variant="destructive"><AlertCircle /><AlertDescription>{error}</AlertDescription></Alert>}
          <p className="text-sm text-muted-foreground">{ogrenci} adlı öğrencideki enstrüman iade alınacak.</p>
          {showDeposit && (
            <div className="flex items-center gap-2">
              <Checkbox id="iade-depozito" checked={depozitoIade} onCheckedChange={(c) => setDepozitoIade(c === true)} />
              <Label htmlFor="iade-depozito">
                Depozito iade edildi{depozito ? ` (${depozito})` : ''}
              </Label>
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>İptal</Button>
            <Button onClick={al} disabled={isPending}>
              {isPending && <Loader2 className="size-4 animate-spin" />}İade al
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export function AktifToggle({ tenantSlug, enstrumanId, aktif }: {
  tenantSlug: string
  enstrumanId: string
  aktif: boolean
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  function degistir() {
    if (aktif && !window.confirm('Enstrüman pasifleştirilsin mi?')) return
    startTransition(async () => {
      const r = await enstrumanAktifligi(tenantSlug, enstrumanId, !aktif)
      if (r.error) toast.error(r.error)
      else { toast.success(aktif ? 'Enstrüman pasifleştirildi.' : 'Enstrüman aktifleştirildi.'); router.refresh() }
    })
  }
  return (
    <Button size="icon-sm" variant="ghost" className="text-muted-foreground"
      onClick={degistir} disabled={isPending}
      aria-label={aktif ? 'Pasifleştir' : 'Aktifleştir'} title={aktif ? 'Pasifleştir' : 'Aktifleştir'}>
      {aktif ? <PowerOff className="size-4" /> : <Power className="size-4" />}
    </Button>
  )
}
