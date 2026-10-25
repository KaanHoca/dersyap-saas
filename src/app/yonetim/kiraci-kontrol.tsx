'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { kiraciPlanDegistir, kiraciStatuDegistir } from './actions'
import { TENANT_STATUS_OPTIONS } from './durum'

/**
 * Kiracı satırında plan veya statü değiştirme kontrolü. Değişiklik sunucu
 * action'ına gider (RPC platform-admin ile korunur); başarıda liste tazelenir.
 */
export function KiraciKontrol({
  tenantId,
  kind,
  current,
  plans,
}: {
  tenantId: string
  kind: 'plan' | 'status'
  current: string
  plans: { code: string; name: string }[]
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  const items =
    kind === 'plan'
      ? Object.fromEntries(plans.map((p) => [p.code, p.name]))
      : Object.fromEntries(TENANT_STATUS_OPTIONS.map((o) => [o.value, o.label]))

  function degistir(value: string | null) {
    if (!value || value === current) return
    startTransition(async () => {
      const r =
        kind === 'plan'
          ? await kiraciPlanDegistir(tenantId, value)
          : await kiraciStatuDegistir(tenantId, value)
      if (r.error) {
        toast.error(r.error)
      } else {
        toast.success(kind === 'plan' ? 'Plan güncellendi.' : 'Statü güncellendi.')
        router.refresh()
      }
    })
  }

  return (
    <Select items={items} value={current} onValueChange={degistir} disabled={isPending}>
      <SelectTrigger className="h-8 w-40" aria-label={kind === 'plan' ? 'Plan' : 'Statü'}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {kind === 'plan'
          ? plans.map((p) => (
              <SelectItem key={p.code} value={p.code}>
                {p.name}
              </SelectItem>
            ))
          : TENANT_STATUS_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
      </SelectContent>
    </Select>
  )
}
