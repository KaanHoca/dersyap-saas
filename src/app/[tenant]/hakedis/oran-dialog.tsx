'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { AlertCircle, Loader2, Pencil, Plus } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { RATE_TYPES } from '@/lib/payroll'
import { oranKaydet } from './actions'

export function OranDialog({ tenantSlug, staffId, staffName, rateType, amount, defaultRateType, showRateTypes }: {
  tenantSlug: string
  /** Saatlik/aylık ücret özelliği açık mı; kapalıysa yalnızca ders başı sunulur. */
  showRateTypes: boolean
  staffId: string
  staffName: string
  rateType: string | null
  amount: number | null
  defaultRateType?: string
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const rateTypes = showRateTypes ? RATE_TYPES : RATE_TYPES.filter((t) => t.value === 'per_session')
  const initialType = rateType ?? defaultRateType ?? 'per_session'
  const [type, setType] = useState(
    rateTypes.some((t) => t.value === initialType) ? initialType : 'per_session',
  )
  const [value, setValue] = useState(amount != null ? String(amount) : '')
  const [error, setError] = useState('')

  const items = Object.fromEntries(rateTypes.map((t) => [t.value, t.label]))
  const hasRate = rateType != null

  function kaydet() {
    startTransition(async () => {
      const r = await oranKaydet(tenantSlug, staffId, type, Number(value) || 0)
      if (r.error) setError(r.error)
      else { setOpen(false); toast.success('Ücret oranı kaydedildi.'); router.refresh() }
    })
  }

  return (
    <Dialog open={open} onOpenChange={(n) => { setOpen(n); setError('') }}>
      <DialogTrigger render={hasRate
        ? <Button variant="ghost" size="icon-sm" aria-label="Oranı düzenle" />
        : <Button variant="outline" size="sm" />}>
        {hasRate ? <Pencil className="size-4" /> : <><Plus className="size-4" />Oran tanımla</>}
      </DialogTrigger>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader><DialogTitle>{staffName} — ücret oranı</DialogTitle></DialogHeader>
        <div className="flex flex-col gap-4">
          {error && <Alert variant="destructive"><AlertCircle /><AlertDescription>{error}</AlertDescription></Alert>}
          <div className="grid gap-2">
            <Label>Ücret türü</Label>
            <Select items={items} value={type} onValueChange={(v) => setType(v ?? 'per_session')}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {rateTypes.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="amount">Tutar (₺)</Label>
            <Input id="amount" type="number" min={0} step="0.01" value={value} onChange={(e) => setValue(e.target.value)} autoFocus />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>İptal</Button>
            <Button onClick={kaydet} disabled={isPending}>{isPending && <Loader2 className="size-4 animate-spin" />}Kaydet</Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}
