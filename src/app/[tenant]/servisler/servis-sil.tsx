'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Trash2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { aracSil, guzergahSil } from './actions'

export function AracSil({ tenantSlug, aracId }: { tenantSlug: string; aracId: string }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  return (
    <Button size="icon-sm" variant="ghost" className="text-muted-foreground hover:text-destructive" disabled={isPending}
      aria-label="Sil" title="Sil"
      onClick={() => { if (!window.confirm('Araç silinsin mi?')) return; startTransition(async () => {
        const r = await aracSil(tenantSlug, aracId); if (r.error) toast.error(r.error); else { toast.success('Araç silindi.'); router.refresh() }
      }) }}>
      <Trash2 className="size-4" />
    </Button>
  )
}

export function GuzergahSil({ tenantSlug, rotaId }: { tenantSlug: string; rotaId: string }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  return (
    <Button size="icon-sm" variant="ghost" className="text-muted-foreground hover:text-destructive" disabled={isPending}
      aria-label="Sil" title="Sil"
      onClick={() => { if (!window.confirm('Güzergah silinsin mi?')) return; startTransition(async () => {
        const r = await guzergahSil(tenantSlug, rotaId); if (r.error) toast.error(r.error); else { toast.success('Güzergah silindi.'); router.refresh() }
      }) }}>
      <Trash2 className="size-4" />
    </Button>
  )
}
