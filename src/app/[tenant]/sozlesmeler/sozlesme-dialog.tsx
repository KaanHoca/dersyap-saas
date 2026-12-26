'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, Loader2, Plus, Search } from 'lucide-react'

import { sozlesmeOlustur, type SozlesmeFormState } from './actions'
import { createClient } from '@/lib/supabase/client'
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
import { formatCurrency } from '@/lib/format'
import { cn } from '@/lib/utils'

type StudentHit = { id: string; full_name: string; student_no: string | null }

/** Sözleşme formunun kurumda açık alanları. */
export type SozlesmeFormOzellikleri = {
  /** `finance.installments`: kapalıyken tek ödeme. */
  installments: boolean
  /** `finance.discounts` */
  discounts: boolean
}

export function SozlesmeDialog({
  tenantSlug,
  tenantId,
  currency,
  presetStudent,
  ozellikler,
}: {
  tenantSlug: string
  tenantId: string
  currency: string
  presetStudent?: { id: string; full_name: string } | null
  ozellikler: SozlesmeFormOzellikleri
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [state, setState] = useState<SozlesmeFormState>({})

  const [student, setStudent] = useState<{ id: string; full_name: string } | null>(presetStudent ?? null)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<StudentHit[]>([])
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Canlı tutar önizlemesi
  const [gross, setGross] = useState('')
  const [discount, setDiscount] = useState('')
  const [count, setCount] = useState('1')
  const discountValue = ozellikler.discounts ? Number(discount.replace(',', '.')) || 0 : 0
  const countValue = ozellikler.installments ? Number(count) : 1
  const net = Math.max(0, (Number(gross.replace(',', '.')) || 0) - discountValue)
  const per = countValue > 0 ? net / countValue : 0

  useEffect(() => {
    if (!open || student) return
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(async () => {
      const supabase = createClient()
      const { data } = await supabase.rpc('search_students', {
        p_tenant_id: tenantId,
        p_query: query || undefined,
        p_status: 'active',
        p_branch_id: undefined,
        p_limit: 6,
        p_offset: 0,
      })
      setResults((data ?? []).map((s: StudentHit) => ({ id: s.id, full_name: s.full_name, student_no: s.student_no })))
    }, 300)
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current) }
  }, [query, open, student, tenantId])

  function onSubmit(fd: FormData) {
    startTransition(async () => {
      const r = await sozlesmeOlustur(tenantSlug, state, fd)
      if (r.success && r.createdId) {
        setOpen(false)
        router.push(`/${tenantSlug}/sozlesmeler/${r.createdId}`)
      } else setState(r)
    })
  }

  function reset() {
    setState({}); setStudent(presetStudent ?? null); setQuery(''); setResults([])
    setGross(''); setDiscount(''); setCount('1')
  }

  const err = (n: string) =>
    state.fieldErrors?.[n] ? <p className="text-xs text-destructive">{state.fieldErrors[n]}</p> : null

  const today = new Date().toISOString().slice(0, 10)

  return (
    <Dialog open={open} onOpenChange={(n) => { setOpen(n); if (n) reset() }}>
      <DialogTrigger render={<Button />}>
        <Plus className="size-4" />
        Yeni Sözleşme
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Yeni ücret sözleşmesi</DialogTitle>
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

          {/* Öğrenci seçimi */}
          <input type="hidden" name="studentId" value={student?.id ?? ''} />
          {student ? (
            <div className="flex items-center justify-between rounded-lg p-2.5 shadow-xs">
              <span className="text-sm font-medium">{student.full_name}</span>
              {!presetStudent && (
                <Button type="button" variant="ghost" size="sm" onClick={() => setStudent(null)}>
                  Değiştir
                </Button>
              )}
            </div>
          ) : (
            <div className="grid gap-2">
              <Label>Öğrenci *</Label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Öğrenci ara…" className="pl-9" autoFocus />
              </div>
              {results.length > 0 && (
                <div className="flex max-h-40 flex-col overflow-y-auto rounded-lg shadow-xs">
                  {results.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => { setStudent({ id: s.id, full_name: s.full_name }); setResults([]) }}
                      className="flex items-center justify-between px-3 py-2 text-left text-sm hover:bg-muted"
                    >
                      <span>{s.full_name}</span>
                      {s.student_no && <span className="text-xs text-muted-foreground">{s.student_no}</span>}
                    </button>
                  ))}
                </div>
              )}
              {err('studentId')}
            </div>
          )}

          <div className="grid gap-2">
            <Label htmlFor="c-title">Başlık</Label>
            <Input id="c-title" name="title" placeholder="Örn. 2026 Güz Dönemi" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="c-gross">Tutar ({currency}) *</Label>
              <Input id="c-gross" name="grossAmount" inputMode="decimal" value={gross} onChange={(e) => setGross(e.target.value)} required />
              {err('grossAmount')}
            </div>
            {ozellikler.discounts && (
              <div className="grid gap-2">
                <Label htmlFor="c-discount">İndirim ({currency})</Label>
                <Input id="c-discount" name="discountAmount" inputMode="decimal" value={discount} onChange={(e) => setDiscount(e.target.value)} />
                {err('discountAmount')}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            {ozellikler.installments && (
              <div className="grid gap-2">
                <Label htmlFor="c-count">Taksit sayısı *</Label>
                <Input id="c-count" name="installmentCount" type="number" min={1} max={60} value={count} onChange={(e) => setCount(e.target.value)} required />
                {err('installmentCount')}
              </div>
            )}
            <div className="grid gap-2">
              <Label htmlFor="c-due">{ozellikler.installments ? 'İlk vade *' : 'Vade *'}</Label>
              <Input id="c-due" name="firstDueDate" type="date" defaultValue={today} required />
              {err('firstDueDate')}
            </div>
          </div>

          {/* Canlı özet */}
          <div className={cn('rounded-lg bg-muted/40 p-3 text-sm', net === 0 && 'opacity-60')}>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Net tutar</span>
              <span className="font-medium">{formatCurrency(net, currency)}</span>
            </div>
            {countValue > 1 && (
              <div className="mt-1 flex justify-between">
                <span className="text-muted-foreground">Aylık taksit ({countValue}×)</span>
                <span className="font-medium">{formatCurrency(per, currency)}</span>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>İptal</Button>
            <Button type="submit" disabled={isPending || !student}>
              {isPending && <Loader2 className="size-4 animate-spin" />}
              Oluştur
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
