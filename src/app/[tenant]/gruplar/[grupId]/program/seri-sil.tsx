'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, Trash2 } from 'lucide-react'
import { toast } from 'sonner'

import { seriSil } from './actions'
import { Button } from '@/components/ui/button'

export function SeriSil({ tenantSlug, grupId, seriId }: { tenantSlug: string; grupId: string; seriId: string }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  function sil() {
    startTransition(async () => {
      const r = await seriSil(tenantSlug, grupId, seriId)
      if (r.error) toast.error(r.error)
      else { toast.success('Ders saati kaldırıldı.'); router.refresh() }
    })
  }

  return (
    <Button variant="ghost" size="icon-sm" onClick={sil} disabled={isPending} aria-label="Kaldır"
      className="text-muted-foreground hover:text-destructive">
      {isPending ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
    </Button>
  )
}
