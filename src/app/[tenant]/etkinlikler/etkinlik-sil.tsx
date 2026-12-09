'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Trash2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { etkinlikSil } from './actions'

export function EtkinlikSil({ tenantSlug, etkinlikId, geriDon }: {
  tenantSlug: string
  etkinlikId: string
  /** Detay sayfasından silinince listeye dön. */
  geriDon?: boolean
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  function sil() {
    if (!window.confirm('Etkinlik silinsin mi?')) return
    startTransition(async () => {
      const r = await etkinlikSil(tenantSlug, etkinlikId)
      if (r.error) toast.error(r.error)
      else {
        toast.success('Etkinlik silindi.')
        if (geriDon) router.push(`/${tenantSlug}/etkinlikler`)
        else router.refresh()
      }
    })
  }
  return (
    <Button size="icon-sm" variant="ghost" className="text-muted-foreground hover:text-destructive"
      onClick={sil} disabled={isPending} aria-label="Sil" title="Sil"><Trash2 className="size-4" /></Button>
  )
}
