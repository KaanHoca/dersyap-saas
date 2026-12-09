'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Printer } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { etkinlikDurumu } from '../actions'

const SECENEKLER = [
  { value: 'planned', label: 'Planlandı' },
  { value: 'completed', label: 'Tamamlandı' },
  { value: 'cancelled', label: 'İptal' },
] as const

export function DurumDegistir({ tenantSlug, etkinlikId, durum }: {
  tenantSlug: string
  etkinlikId: string
  durum: string
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  function degistir(yeni: (typeof SECENEKLER)[number]['value']) {
    startTransition(async () => {
      const r = await etkinlikDurumu(tenantSlug, etkinlikId, yeni)
      if (r.error) toast.error(r.error)
      else { toast.success('Durum güncellendi.'); router.refresh() }
    })
  }
  return (
    <div className="flex flex-wrap gap-1.5">
      {SECENEKLER.map((s) => (
        <Button key={s.value} size="sm" variant={durum === s.value ? 'default' : 'outline'}
          disabled={isPending || durum === s.value} onClick={() => degistir(s.value)}>
          {s.label}
        </Button>
      ))}
    </div>
  )
}

export function YazdirButonu() {
  return (
    <Button variant="outline" size="sm" onClick={() => window.print()}>
      <Printer className="size-4" />Programı yazdır
    </Button>
  )
}
