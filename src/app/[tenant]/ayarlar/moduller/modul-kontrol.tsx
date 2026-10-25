'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Plus, X } from 'lucide-react'

import { Switch } from '@/components/ui/switch'
import { Button } from '@/components/ui/button'
import { ButtonLink } from '@/components/ui/button-link'
import { eklentiKaldir, modulDegistir } from '../actions'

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
 * - Kapsam dışı eklenti: "Ekle" → eklenti seçili olarak satın alma akışına;
 *   satın alındıktan sonra anahtar + "Kaldır"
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

  function eklentiyiKaldir() {
    startTransition(async () => {
      const r = await eklentiKaldir(tenantSlug, durum.code)
      if (r.error) {
        toast.error(r.error)
      } else {
        toast.success('Eklenti kaldırıldı.')
        router.refresh()
      }
    })
  }

  // Çekirdek: kilitli, hep açık
  if (durum.isCore) {
    return <Switch checked disabled aria-label="Çekirdek modül" />
  }

  // Kapsam dışı eklenti: satın alma akışına yönlendir
  if (durum.isAddon && !durum.entitled && !durum.added) {
    return (
      <ButtonLink href={`/${tenantSlug}/satin-al?eklenti=${durum.code}`} size="sm" variant="outline">
        <Plus className="size-4" />
        Ekle
      </ButtonLink>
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
          onClick={eklentiyiKaldir}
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
