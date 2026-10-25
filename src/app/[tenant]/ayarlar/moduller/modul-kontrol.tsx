'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Plus, X } from 'lucide-react'

import { Switch } from '@/components/ui/switch'
import { Button } from '@/components/ui/button'
import { modulDegistir, eklentiDegistir } from '../actions'

export type ModulDurum = {
  code: string
  isCore: boolean
  isAddon: boolean
  monthlyPrice: number
  enabled: boolean
  /** Plan/eklenti/deneme kapsamında açılabilir mi */
  entitled: boolean
  /** Eklenti olarak eklenmiş mi (tenant_addons) */
  added: boolean
}

/**
 * Modülün hak durumuna göre doğru kontrolü gösterir:
 * - Çekirdek: her zaman açık (kilitli anahtar)
 * - Kapsamda (dahil/eklenti-ekli/deneme): aç-kapa anahtarı
 * - Kapsam dışı eklenti: "Ekle" düğmesi; eklendikten sonra anahtar + "Kaldır"
 */
export function ModulKontrol({
  tenantSlug,
  durum,
}: {
  tenantSlug: string
  durum: ModulDurum
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [on, setOn] = useState(durum.enabled)

  function toggle(next: boolean) {
    setOn(next)
    startTransition(async () => {
      const r = await modulDegistir(tenantSlug, durum.code, next)
      if (r.error) {
        setOn(!next)
        toast.error(r.error)
      } else {
        toast.success(next ? 'Modül açıldı.' : 'Modül kapatıldı.')
        router.refresh()
      }
    })
  }

  function eklentiyiDegistir(add: boolean) {
    startTransition(async () => {
      const r = await eklentiDegistir(tenantSlug, durum.code, add)
      if (r.error) {
        toast.error(r.error)
      } else {
        toast.success(add ? 'Eklenti eklendi.' : 'Eklenti kaldırıldı.')
        router.refresh()
      }
    })
  }

  // Çekirdek: kilitli, hep açık
  if (durum.isCore) {
    return <Switch checked disabled aria-label="Çekirdek modül" />
  }

  // Kapsam dışı eklenti: satın al / ekle
  if (durum.isAddon && !durum.entitled && !durum.added) {
    return (
      <Button size="sm" variant="outline" disabled={isPending} onClick={() => eklentiyiDegistir(true)}>
        <Plus className="size-4" />
        Ekle
      </Button>
    )
  }

  // Kapsamda: aç-kapa (+ eklenti ise kaldır)
  return (
    <div className="flex items-center gap-2">
      {durum.added && (
        <Button
          size="icon-sm"
          variant="ghost"
          className="text-muted-foreground hover:text-destructive"
          disabled={isPending}
          onClick={() => eklentiyiDegistir(false)}
          aria-label="Eklentiyi kaldır"
          title="Eklentiyi kaldır"
        >
          <X className="size-4" />
        </Button>
      )}
      <Switch
        checked={on}
        onCheckedChange={toggle}
        disabled={isPending}
        aria-label="Modülü aç/kapat"
      />
    </div>
  )
}
