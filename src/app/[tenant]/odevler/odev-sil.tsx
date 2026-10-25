'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Trash2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { odevSil } from './actions'

export function OdevSil({ tenantSlug, odevId }: { tenantSlug: string; odevId: string }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  function sil() {
    if (!window.confirm('Ödev silinsin mi?')) return
    startTransition(async () => {
      const r = await odevSil(tenantSlug, odevId)
      if (r.error) toast.error(r.error)
      else { toast.success('Ödev silindi.'); router.refresh() }
    })
  }
  return (
    <Button size="icon-sm" variant="ghost" className="text-muted-foreground hover:text-destructive"
      onClick={sil} disabled={isPending} aria-label="Sil" title="Sil">
      <Trash2 className="size-4" />
    </Button>
  )
}
