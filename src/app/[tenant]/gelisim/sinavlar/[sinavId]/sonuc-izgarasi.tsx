'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Check, Loader2, Trash2 } from 'lucide-react'
import { toast } from 'sonner'

import { adayCikar, sonuclariKaydet } from './actions'
import { SONUC_ETIKETLERI } from '../../ortak'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

export type AdaySatiri = {
  candidateId: string
  fullName: string
  /** Bölüm adı -> girilen puan (metin). */
  scores: Record<string, string>
  result: string
  note: string
  /** Veritabanının hesapladığı toplam; yalnızca gösterilir. */
  totalScore: number | null
}

function initials(name: string): string {
  const p = name.trim().split(/\s+/).filter(Boolean)
  if (!p.length) return '?'
  return ((p[0]![0] ?? '') + (p.length > 1 ? p[p.length - 1]![0] : '')).toLocaleUpperCase('tr-TR')
}

const GECTI = ['pass', 'merit', 'distinction']

export function SonucIzgarasi({ tenantSlug, sinavId, sections, maxScore, hasLevel, canManage, initialRows }: {
  tenantSlug: string
  sinavId: string
  sections: string[]
  maxScore: number
  /** Sınavın hedef seviyesi varsa geçenlere "Seviye işlendi" rozeti gösterilir. */
  hasLevel: boolean
  canManage: boolean
  initialRows: AdaySatiri[]
}) {
  const router = useRouter()
  const [rows, setRows] = useState<AdaySatiri[]>(initialRows)
  const [isPending, startTransition] = useTransition()

  function setScore(id: string, section: string, value: string) {
    const v = value.replace(',', '.').replace(/[^0-9.]/g, '')
    setRows((prev) => prev.map((r) => (r.candidateId === id ? { ...r, scores: { ...r.scores, [section]: v } } : r)))
  }
  function patch(id: string, p: Partial<AdaySatiri>) {
    setRows((prev) => prev.map((r) => (r.candidateId === id ? { ...r, ...p } : r)))
  }

  function kaydet() {
    const payload = rows.map((r) => {
      const scores: Record<string, number> = {}
      for (const s of sections) {
        const raw = r.scores[s]
        if (raw !== undefined && raw !== '' && !Number.isNaN(Number(raw))) scores[s] = Number(raw)
      }
      return { candidateId: r.candidateId, scores, result: r.result, note: r.note }
    })
    startTransition(async () => {
      const r = await sonuclariKaydet(tenantSlug, sinavId, JSON.stringify(payload))
      if (r.error) toast.error(r.error)
      else { toast.success(`${r.saved} aday kaydedildi.`); router.refresh() }
    })
  }

  function cikar(id: string) {
    if (!window.confirm('Aday sınavdan çıkarılsın mı?')) return
    startTransition(async () => {
      const r = await adayCikar(tenantSlug, sinavId, id)
      if (r.error) toast.error(r.error)
      else { toast.success('Aday çıkarıldı.'); router.refresh() }
    })
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="overflow-x-auto rounded-lg shadow-xs">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/40 text-xs text-muted-foreground">
              <th className="px-3 py-2 text-left font-medium">Aday</th>
              {sections.map((s) => <th key={s} className="w-24 px-2 py-2 text-center font-medium">{s}</th>)}
              <th className="w-24 px-2 py-2 text-center font-medium">Toplam / {maxScore}</th>
              <th className="w-44 px-2 py-2 text-left font-medium">Sonuç</th>
              <th className="min-w-40 px-2 py-2 text-left font-medium">Not</th>
              {canManage && <th className="w-10 px-2 py-2" />}
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((r) => (
              <tr key={r.candidateId}>
                <td className="px-3 py-1.5">
                  <div className="flex items-center gap-2">
                    <Avatar className="size-7"><AvatarFallback className="text-[0.65rem]">{initials(r.fullName)}</AvatarFallback></Avatar>
                    <div className="min-w-0">
                      <div className="truncate">{r.fullName}</div>
                      {hasLevel && GECTI.includes(r.result) && (
                        <Badge variant="outline" className="text-[0.6rem] border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">Seviye işlendi</Badge>
                      )}
                    </div>
                  </div>
                </td>
                {sections.map((s) => (
                  <td key={s} className="px-2 py-1.5">
                    <Input inputMode="decimal" value={r.scores[s] ?? ''} disabled={!canManage}
                      onChange={(e) => setScore(r.candidateId, s, e.target.value)} className="h-8 text-center" />
                  </td>
                ))}
                <td className="px-2 py-1.5 text-center font-semibold tabular-nums">
                  {r.totalScore !== null ? r.totalScore : '—'}
                </td>
                <td className="px-2 py-1.5">
                  <Select items={SONUC_ETIKETLERI} value={r.result} disabled={!canManage}
                    onValueChange={(v) => patch(r.candidateId, { result: v ?? 'pending' })}>
                    <SelectTrigger size="sm" className="w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {Object.entries(SONUC_ETIKETLERI).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </td>
                <td className="px-2 py-1.5">
                  <Input value={r.note} disabled={!canManage} maxLength={500}
                    onChange={(e) => patch(r.candidateId, { note: e.target.value })} className="h-8" />
                </td>
                {canManage && (
                  <td className="px-2 py-1.5">
                    <Button size="icon-sm" variant="ghost" className="text-muted-foreground hover:text-destructive"
                      onClick={() => cikar(r.candidateId)} disabled={isPending} aria-label="Adayı çıkar" title="Adayı çıkar">
                      <Trash2 className="size-4" />
                    </Button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {canManage && (
        <div className="sticky bottom-4 flex items-center justify-end">
          <Button onClick={kaydet} disabled={isPending || rows.length === 0} size="lg" className="shadow-lg">
            {isPending ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}Kaydet
          </Button>
        </div>
      )}
    </div>
  )
}
