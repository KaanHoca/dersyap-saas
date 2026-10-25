'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, Trash2 } from 'lucide-react'
import { toast } from 'sonner'

import { tahsilatSil } from '../actions'
import { Button } from '@/components/ui/button'

export function TahsilatSil({ tenantSlug, contractId, paymentId }: { tenantSlug: string; contractId: string; paymentId: string }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  function sil() {
    startTransition(async () => {
      const r = await tahsilatSil(tenantSlug, contractId, paymentId)
      if (r.error) toast.error(r.error)
      else { toast.success('Tahsilat silindi.'); router.refresh() }
    })
  }
  return (
    <Button variant="ghost" size="icon-sm" onClick={sil} disabled={isPending} aria-label="Sil"
      className="text-muted-foreground hover:text-destructive">
      {isPending ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-3.5" />}
    </Button>
  )
}
