'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Eye, EyeOff, Loader2 } from 'lucide-react'

import { alanDurumDegistir } from './actions'
import { Button } from '@/components/ui/button'

/** Alanı pasifleştirir ya da yeniden etkinleştirir (değerler silinmez). */
export function AlanDurumButonu({ tenantSlug, alanId, etkin }: {
  tenantSlug: string
  alanId: string
  etkin: boolean
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  function degistir() {
    if (etkin && !window.confirm('Alan pasifleştirilsin mi? Formlarda görünmez; kayıtlı değerler korunur.')) return
    startTransition(async () => {
      const r = await alanDurumDegistir(tenantSlug, alanId, !etkin)
      if (r.error) toast.error(r.error)
      else { toast.success(etkin ? 'Alan pasifleştirildi.' : 'Alan etkinleştirildi.'); router.refresh() }
    })
  }

  return (
    <Button
      variant="ghost"
      size="icon-sm"
      onClick={degistir}
      disabled={isPending}
      aria-label={etkin ? 'Pasifleştir' : 'Etkinleştir'}
      title={etkin ? 'Pasifleştir' : 'Etkinleştir'}
    >
      {isPending ? <Loader2 className="size-4 animate-spin" /> : etkin ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
    </Button>
  )
}
