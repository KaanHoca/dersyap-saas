'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Eye, EyeOff, Trash2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { seviyeDurumDegistir, seviyeKaydiSil } from './actions'

/** Seviyeyi pasifleştir / yeniden etkinleştir. */
export function SeviyeDurum({ tenantSlug, seviyeId, aktif }: {
  tenantSlug: string
  seviyeId: string
  aktif: boolean
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  function degistir() {
    startTransition(async () => {
      const r = await seviyeDurumDegistir(tenantSlug, seviyeId, !aktif)
      if (r.error) toast.error(r.error)
      else { toast.success(aktif ? 'Seviye pasifleştirildi.' : 'Seviye etkinleştirildi.'); router.refresh() }
    })
  }
  const etiket = aktif ? 'Pasifleştir' : 'Etkinleştir'
  return (
    <Button size="icon-sm" variant="ghost" className="text-muted-foreground" onClick={degistir}
      disabled={isPending} aria-label={etiket} title={etiket}>
      {aktif ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
    </Button>
  )
}

export function SeviyeKaydiSil({ tenantSlug, kayitId }: { tenantSlug: string; kayitId: string }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  function sil() {
    if (!window.confirm('Seviye kaydı silinsin mi?')) return
    startTransition(async () => {
      const r = await seviyeKaydiSil(tenantSlug, kayitId)
      if (r.error) toast.error(r.error)
      else { toast.success('Seviye kaydı silindi.'); router.refresh() }
    })
  }
  return (
    <Button size="icon-sm" variant="ghost" className="text-muted-foreground hover:text-destructive"
      onClick={sil} disabled={isPending} aria-label="Sil" title="Sil"><Trash2 className="size-4" /></Button>
  )
}
