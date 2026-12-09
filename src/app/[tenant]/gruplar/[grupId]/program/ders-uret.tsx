'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { CalendarPlus, Loader2 } from 'lucide-react'
import { toast } from 'sonner'

import { dersUret } from './actions'
import { formatDate } from '@/lib/format'
import { Button } from '@/components/ui/button'

/**
 * Grubun tekrar kurallarından ders oturumlarını üretir. Sonucu bildirimle
 * gösterir: üretilen, atlanan tatil, çakışan sayısı. Tekrar basmak güvenlidir —
 * var olan dersler yeniden oluşmaz.
 */
export function DersUret({ tenantSlug, grupId }: { tenantSlug: string; grupId: string }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [done, setDone] = useState(false)

  function uret() {
    startTransition(async () => {
      const r = await dersUret(tenantSlug, grupId)
      if (r.error) {
        toast.error(r.error)
        return
      }
      setDone(true)
      const parts = [`${r.created} ders üretildi`]
      if (r.holidays) parts.push(`${r.holidays} tatil atlandı`)
      if (r.conflicts) {
        const dates = (r.conflictDates ?? []).slice(0, 6).map((d) => formatDate(d)).join(', ')
        parts.push(`${r.conflicts} çakışma atlandı${dates ? ` (${dates}${(r.conflictDates?.length ?? 0) > 6 ? '…' : ''})` : ''}`)
      }
      if (r.created === 0 && !r.holidays && !r.conflicts) {
        toast.info('Yeni ders üretilmedi (hepsi zaten mevcut olabilir).')
      } else {
        toast.success(parts.join(', ') + '.')
      }
      router.refresh()
    })
  }

  return (
    <Button variant="outline" size="sm" onClick={uret} disabled={isPending}>
      {isPending ? <Loader2 className="size-4 animate-spin" /> : <CalendarPlus className="size-4" />}
      {done ? 'Tekrar üret' : 'Dersleri üret'}
    </Button>
  )
}
