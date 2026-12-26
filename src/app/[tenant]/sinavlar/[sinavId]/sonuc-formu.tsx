'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Check, Loader2 } from 'lucide-react'
import { toast } from 'sonner'

import { sonuclariKaydet } from '../actions'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { computeNet } from '@/lib/exams'
import { cn } from '@/lib/utils'

type Row = {
  studentId: string
  fullName: string
  correct: string
  wrong: string
  blank: string
}

function initials(name: string): string {
  const p = name.trim().split(/\s+/).filter(Boolean)
  if (!p.length) return '?'
  return ((p[0]![0] ?? '') + (p.length > 1 ? p[p.length - 1]![0] : '')).toLocaleUpperCase('tr-TR')
}

/**
 * Sınav sonucu giriş ızgarası. Doğru/yanlış/boş girildikçe net canlı
 * hesaplanır. `penalty` yalnızca önizleme içindir (ceza kapalıysa 0); kayıtta
 * net sunucuda sınavın saklı cezasıyla yeniden hesaplanır.
 */
export function SonucFormu({
  tenantSlug,
  sinavId,
  penalty,
  initialRows,
}: {
  tenantSlug: string
  sinavId: string
  penalty: number
  initialRows: Row[]
}) {
  const router = useRouter()
  const [rows, setRows] = useState<Row[]>(initialRows)
  const [isPending, startTransition] = useTransition()

  function set(studentId: string, field: 'correct' | 'wrong' | 'blank', value: string) {
    // sadece rakam
    const v = value.replace(/[^0-9]/g, '')
    setRows((prev) => prev.map((r) => (r.studentId === studentId ? { ...r, [field]: v } : r)))
  }

  const netOf = (r: Row) => computeNet(Number(r.correct) || 0, Number(r.wrong) || 0, penalty)

  const filledCount = useMemo(
    () => rows.filter((r) => r.correct || r.wrong || r.blank).length,
    [rows],
  )

  function kaydet() {
    startTransition(async () => {
      const marks = rows.map((r) => ({
        studentId: r.studentId,
        correct: Number(r.correct) || 0,
        wrong: Number(r.wrong) || 0,
        blank: Number(r.blank) || 0,
      }))
      const r = await sonuclariKaydet(tenantSlug, sinavId, JSON.stringify(marks))
      if (r.error) toast.error(r.error)
      else { toast.success(`${r.saved} sonuç kaydedildi.`); router.refresh() }
    })
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="overflow-x-auto rounded-lg shadow-xs">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/40 text-xs text-muted-foreground">
              <th className="px-3 py-2 text-left font-medium">Öğrenci</th>
              <th className="w-20 px-2 py-2 text-center font-medium text-emerald-700 dark:text-emerald-300">Doğru</th>
              <th className="w-20 px-2 py-2 text-center font-medium text-rose-700 dark:text-rose-300">Yanlış</th>
              <th className="w-20 px-2 py-2 text-center font-medium text-muted-foreground">Boş</th>
              <th className="w-20 px-3 py-2 text-right font-medium">Net</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((r) => (
              <tr key={r.studentId}>
                <td className="px-3 py-1.5">
                  <div className="flex items-center gap-2">
                    <Avatar className="size-7"><AvatarFallback className="text-[0.65rem]">{initials(r.fullName)}</AvatarFallback></Avatar>
                    <span className="truncate">{r.fullName}</span>
                  </div>
                </td>
                <td className="px-2 py-1.5">
                  <Input inputMode="numeric" value={r.correct} onChange={(e) => set(r.studentId, 'correct', e.target.value)} className="h-8 text-center" />
                </td>
                <td className="px-2 py-1.5">
                  <Input inputMode="numeric" value={r.wrong} onChange={(e) => set(r.studentId, 'wrong', e.target.value)} className="h-8 text-center" />
                </td>
                <td className="px-2 py-1.5">
                  <Input inputMode="numeric" value={r.blank} onChange={(e) => set(r.studentId, 'blank', e.target.value)} className="h-8 text-center" />
                </td>
                <td className={cn('px-3 py-1.5 text-right font-semibold tabular-nums', (r.correct || r.wrong) ? 'text-foreground' : 'text-muted-foreground')}>
                  {(r.correct || r.wrong) ? netOf(r).toFixed(2) : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="sticky bottom-4 flex items-center justify-between gap-3">
        <span className="text-sm text-muted-foreground">{filledCount} öğrenci dolduruldu</span>
        <Button onClick={kaydet} disabled={isPending || filledCount === 0} size="lg" className="shadow-lg">
          {isPending ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
          Sonuçları Kaydet
        </Button>
      </div>
    </div>
  )
}
