'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, Loader2, Plus } from 'lucide-react'

import { tahsilatEkle, type SozlesmeFormState } from '../actions'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { PAYMENT_METHODS } from '@/lib/finance'
import { formatCurrency, formatDate } from '@/lib/format'

type OpenInstallment = { id: string; sequence: number; due_date: string; remaining: number }

export function TahsilatDialog({
  tenantSlug,
  contractId,
  studentId,
  currency,
  openInstallments,
  presetInstallmentId,
  presetAmount,
  label = 'Tahsilat ekle',
  paymentDetails,
}: {
  tenantSlug: string
  contractId: string
  studentId: string
  currency: string
  openInstallments: OpenInstallment[]
  presetInstallmentId?: string
  presetAmount?: number
  label?: string
  /** `finance.payment_details`: ödeme yöntemi ve referans alanları. */
  paymentDetails: boolean
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [state, setState] = useState<SozlesmeFormState>({})

  const action = tahsilatEkle.bind(null, tenantSlug, contractId, studentId)

  function onSubmit(fd: FormData) {
    startTransition(async () => {
      const r = await action(state, fd)
      if (r.success) { setOpen(false); router.refresh() }
      else setState(r)
    })
  }

  const err = (n: string) =>
    state.fieldErrors?.[n] ? <p className="text-xs text-destructive">{state.fieldErrors[n]}</p> : null
  const today = new Date().toISOString().slice(0, 10)

  return (
    <Dialog open={open} onOpenChange={(n) => { setOpen(n); if (n) setState({}) }}>
      <DialogTrigger render={<Button size="sm" variant={presetInstallmentId ? 'outline' : 'default'} />}>
        <Plus className="size-4" />
        {label}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Tahsilat kaydet</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => { e.preventDefault(); onSubmit(new FormData(e.currentTarget)) }}
          className="flex flex-col gap-4"
        >
          {state.error && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertDescription>{state.error}</AlertDescription>
            </Alert>
          )}

          <div className="grid gap-2">
            <Label htmlFor="p-inst">Taksit</Label>
            <Select
              name="installmentId"
              defaultValue={presetInstallmentId ?? ''}
              items={{
                '': 'Genel (taksit seçme)',
                ...Object.fromEntries(openInstallments.map((i) => [
                  i.id,
                  `${i.sequence}. taksit · ${formatDate(i.due_date)} · ${formatCurrency(i.remaining, currency)}`,
                ])),
              }}
            >
              <SelectTrigger id="p-inst">
                <SelectValue placeholder="Genel (taksit seçme)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">Genel (taksit seçme)</SelectItem>
                {openInstallments.map((i) => (
                  <SelectItem key={i.id} value={i.id}>
                    {i.sequence}. taksit · {formatDate(i.due_date)} · {formatCurrency(i.remaining, currency)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="p-amount">Tutar ({currency}) *</Label>
              <Input id="p-amount" name="amount" inputMode="decimal" defaultValue={presetAmount ? String(presetAmount) : ''} required autoFocus />
              {err('amount')}
            </div>
            <div className="grid gap-2">
              <Label htmlFor="p-date">Tarih *</Label>
              <Input id="p-date" name="paidAt" type="date" defaultValue={today} required />
            </div>
          </div>

          {paymentDetails && (
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-2">
                <Label htmlFor="p-method">Yöntem</Label>
                <Select name="method" defaultValue="cash" items={Object.fromEntries(PAYMENT_METHODS.map((m) => [m.value, m.label]))}>
                  <SelectTrigger id="p-method"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {PAYMENT_METHODS.map((m) => (
                      <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="p-ref">Referans</Label>
                <Input id="p-ref" name="reference" placeholder="Dekont no…" />
              </div>
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>İptal</Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="size-4 animate-spin" />}
              Kaydet
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
