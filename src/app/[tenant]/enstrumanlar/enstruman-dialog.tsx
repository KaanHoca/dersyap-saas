'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, Loader2, Pencil, Plus } from 'lucide-react'

import { enstrumanKaydet, type EnstrumanFormState } from './actions'
import { DURUM_ETIKETLERI } from './etiketler'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'

export type Enstruman = {
  id: string
  name: string
  subject_id: string | null
  brand: string | null
  serial_no: string | null
  condition: string
  monthly_fee: number | null
  deposit_amount: number | null
  notes: string | null
  is_active: boolean
}

const YOK = '__yok'

export function EnstrumanDialog({ tenantSlug, enstruman, subjects, subjectLabel, showDeposit, trigger }: {
  tenantSlug: string
  enstruman?: Enstruman
  subjects: { id: string; name: string }[]
  subjectLabel: string
  /** instrument_rental.deposit kapalıysa depozito alanı yok. */
  showDeposit: boolean
  trigger?: 'button' | 'icon'
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [state, setState] = useState<EnstrumanFormState>({})
  const [subjectId, setSubjectId] = useState(enstruman?.subject_id ?? YOK)
  const [condition, setCondition] = useState(enstruman?.condition ?? 'good')

  const isEdit = Boolean(enstruman)
  const subjectItems: Record<string, string> = { [YOK]: 'Seçilmedi', ...Object.fromEntries(subjects.map((s) => [s.id, s.name])) }

  function onSubmit(fd: FormData) {
    startTransition(async () => {
      const r = await enstrumanKaydet(tenantSlug, enstruman?.id ?? null, state, fd)
      if (r.success) { setOpen(false); router.refresh() }
      else setState(r)
    })
  }
  const err = (n: string) =>
    state.fieldErrors?.[n] ? <p className="text-xs text-destructive">{state.fieldErrors[n]}</p> : null

  return (
    <Dialog open={open} onOpenChange={(n) => { setOpen(n); if (n) setState({}) }}>
      <DialogTrigger render={trigger === 'icon' ? <Button variant="ghost" size="icon-sm" aria-label="Düzenle" /> : <Button />}>
        {trigger === 'icon' ? <Pencil className="size-4" /> : <><Plus className="size-4" />Yeni Enstrüman</>}
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader><DialogTitle>{isEdit ? 'Enstrümanı düzenle' : 'Yeni enstrüman'}</DialogTitle></DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); onSubmit(new FormData(e.currentTarget)) }} className="flex flex-col gap-4">
          {state.error && <Alert variant="destructive"><AlertCircle /><AlertDescription>{state.error}</AlertDescription></Alert>}
          <div className="grid gap-2">
            <Label htmlFor="i-name">Ad *</Label>
            <Input id="i-name" name="name" defaultValue={enstruman?.name ?? ''} required autoFocus placeholder="Akustik gitar, keman…" />
            {err('name')}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label>{subjectLabel}</Label>
              <input type="hidden" name="subjectId" value={subjectId === YOK ? '' : subjectId} />
              <Select items={subjectItems} value={subjectId} onValueChange={(v) => setSubjectId(v ?? YOK)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={YOK}>Seçilmedi</SelectItem>
                  {subjects.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>Durum *</Label>
              <input type="hidden" name="condition" value={condition} />
              <Select items={DURUM_ETIKETLERI} value={condition} onValueChange={(v) => setCondition(v ?? 'good')}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(DURUM_ETIKETLERI).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="i-brand">Marka</Label>
              <Input id="i-brand" name="brand" defaultValue={enstruman?.brand ?? ''} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="i-serial">Seri no</Label>
              <Input id="i-serial" name="serialNo" defaultValue={enstruman?.serial_no ?? ''} />
            </div>
          </div>
          <div className={showDeposit ? 'grid grid-cols-2 gap-3' : 'grid gap-3'}>
            <div className="grid gap-2">
              <Label htmlFor="i-fee">Aylık kira (₺)</Label>
              <Input id="i-fee" name="monthlyFee" type="number" min={0} step="0.01" defaultValue={enstruman?.monthly_fee ?? ''} />
              {err('monthlyFee')}
            </div>
            {showDeposit && (
              <div className="grid gap-2">
                <Label htmlFor="i-deposit">Depozito (₺)</Label>
                <Input id="i-deposit" name="depositAmount" type="number" min={0} step="0.01" defaultValue={enstruman?.deposit_amount ?? ''} />
                {err('depositAmount')}
              </div>
            )}
          </div>
          <div className="grid gap-2">
            <Label htmlFor="i-notes">Not</Label>
            <Textarea id="i-notes" name="notes" rows={2} defaultValue={enstruman?.notes ?? ''} />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>İptal</Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="size-4 animate-spin" />}{isEdit ? 'Kaydet' : 'Ekle'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
