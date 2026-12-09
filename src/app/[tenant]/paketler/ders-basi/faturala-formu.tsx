'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react'

import { dersleriFaturala, type FaturaSonucu } from './actions'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { formatCurrency } from '@/lib/format'

type Satir = { student_id: string; student_name: string; lesson_count: number; amount: number }

export function FaturalaForm({ tenantSlug, bas, bit, satirlar, defaultDue, currency, canContract }: {
  tenantSlug: string
  bas: string
  bit: string
  satirlar: Satir[]
  defaultDue: string
  currency: string
  /** finans modülü açık ve finance.contract.manage izni var */
  canContract: boolean
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [secili, setSecili] = useState<Set<string>>(() => new Set(satirlar.map((s) => s.student_id)))
  const [vade, setVade] = useState(defaultDue)
  const [error, setError] = useState('')
  const [sonuc, setSonuc] = useState<FaturaSonucu[] | null>(null)

  const seciliSatirlar = satirlar.filter((s) => secili.has(s.student_id))
  const toplam = seciliSatirlar.reduce((t, s) => t + s.amount, 0)
  const toplamDers = seciliSatirlar.reduce((t, s) => t + s.lesson_count, 0)
  const hepsi = satirlar.length > 0 && seciliSatirlar.length === satirlar.length

  function degistir(id: string, on: boolean) {
    setSecili((prev) => {
      const next = new Set(prev)
      if (on) next.add(id); else next.delete(id)
      return next
    })
  }

  function olustur() {
    setError('')
    if (seciliSatirlar.length === 0) { setError('En az bir öğrenci seçin.'); return }
    if (!vade) { setError('Vade tarihi gerekli.'); return }
    if (!window.confirm(`${seciliSatirlar.length} öğrenci için ${formatCurrency(toplam, currency)} tutarında sözleşme oluşturulsun mu?`)) return
    startTransition(async () => {
      const r = await dersleriFaturala(tenantSlug, bas, bit, vade, seciliSatirlar.map((s) => s.student_id))
      if (r.error) setError(r.error)
      else {
        setSonuc(r.sonuc ?? [])
        toast.success(`${r.sonuc?.length ?? 0} sözleşme oluşturuldu.`)
        router.refresh()
      }
    })
  }

  if (sonuc) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
            {sonuc.length} sözleşme oluşturuldu
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col divide-y">
          {sonuc.length === 0 && <p className="text-sm text-muted-foreground">Faturalanacak ders bulunamadı.</p>}
          {sonuc.map((s) => (
            <div key={s.contract_id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
              <div>
                <div className="text-sm font-medium">{s.student_name}</div>
                <div className="text-xs text-muted-foreground">{s.lesson_count} ders</div>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm tabular-nums">{formatCurrency(s.amount, currency)}</span>
                <Link href={`/${tenantSlug}/sozlesmeler/${s.contract_id}`} className="text-sm underline">Sözleşme</Link>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    )
  }

  if (satirlar.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed bg-muted/20 py-14 text-center">
        <p className="font-medium">Bu dönemde faturalanacak ders yok</p>
        <p className="max-w-md text-sm text-muted-foreground">
          Tarih aralığını değiştirin ya da derslerde ücret tanımlı olduğundan emin olun.
        </p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="overflow-hidden rounded-lg border shadow-xs">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40">
              <TableHead className="w-10">
                <Checkbox
                  checked={hepsi}
                  onCheckedChange={(v) => setSecili(v ? new Set(satirlar.map((s) => s.student_id)) : new Set())}
                  aria-label="Tümünü seç"
                />
              </TableHead>
              <TableHead>Öğrenci</TableHead>
              <TableHead className="text-center">Ders sayısı</TableHead>
              <TableHead className="text-right">Tutar</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {satirlar.map((s) => (
              <TableRow key={s.student_id}>
                <TableCell>
                  <Checkbox
                    checked={secili.has(s.student_id)}
                    onCheckedChange={(v) => degistir(s.student_id, Boolean(v))}
                    aria-label={`${s.student_name} seç`}
                  />
                </TableCell>
                <TableCell className="font-medium">{s.student_name}</TableCell>
                <TableCell className="text-center tabular-nums">{s.lesson_count}</TableCell>
                <TableCell className="text-right tabular-nums">{formatCurrency(s.amount, currency)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell />
              <TableCell className="font-medium">Toplam ({seciliSatirlar.length} öğrenci)</TableCell>
              <TableCell className="text-center font-medium tabular-nums">{toplamDers}</TableCell>
              <TableCell className="text-right font-medium tabular-nums">{formatCurrency(toplam, currency)}</TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </div>

      {error && <Alert variant="destructive"><AlertCircle /><AlertDescription>{error}</AlertDescription></Alert>}
      {!canContract && (
        <Alert><AlertCircle /><AlertDescription>Sözleşme oluşturmak için finans modülü ve sözleşme yönetim yetkisi gerekir.</AlertDescription></Alert>
      )}

      <div className="flex flex-wrap items-end gap-3">
        <div className="grid gap-2">
          <Label htmlFor="vade">Vade tarihi *</Label>
          <Input id="vade" type="date" value={vade} onChange={(e) => setVade(e.target.value)} />
        </div>
        <Button onClick={olustur} disabled={isPending || !canContract || seciliSatirlar.length === 0}>
          {isPending && <Loader2 className="size-4 animate-spin" />}Sözleşmeleri oluştur
        </Button>
      </div>
    </div>
  )
}
