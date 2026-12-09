'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Trash2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { sinavSil } from './actions'

export function SinavSil({ tenantSlug, sinavId, yonlendir }: {
  tenantSlug: string
  sinavId: string
  /** Detay sayfasından silindiyse listeye dön. */
  yonlendir?: boolean
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  function sil() {
    if (!window.confirm('Sınav silinsin mi?')) return
    startTransition(async () => {
      const r = await sinavSil(tenantSlug, sinavId)
      if (r.error) toast.error(r.error)
      else {
        toast.success('Sınav silindi.')
        if (yonlendir) router.push(`/${tenantSlug}/gelisim/sinavlar`)
        else router.refresh()
      }
    })
  }
  return (
    <Button size="icon-sm" variant="ghost" className="text-muted-foreground hover:text-destructive"
      onClick={sil} disabled={isPending} aria-label="Sil" title="Sil"><Trash2 className="size-4" /></Button>
  )
}
