'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, X } from 'lucide-react'
import { toast } from 'sonner'

import { kayitKaldir } from '../actions'
import { Button } from '@/components/ui/button'

/**
 * Öğrencinin gruptan kaydını kaldırır (status='left'). Kayıt silinmez —
 * geçmiş yoklama ve devam bilgisi korunur.
 */
export function KayitKaldir({
  tenantSlug,
  grupId,
  enrollmentId,
}: {
  tenantSlug: string
  grupId: string
  enrollmentId: string
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  function kaldir() {
    startTransition(async () => {
      const r = await kayitKaldir(tenantSlug, grupId, enrollmentId)
      if (r.error) toast.error(r.error)
      else {
        toast.success('Öğrenci gruptan çıkarıldı.')
        router.refresh()
      }
    })
  }

  return (
    <Button
      variant="ghost"
      size="icon-sm"
      onClick={kaldir}
      disabled={isPending}
      aria-label="Gruptan çıkar"
      className="text-muted-foreground hover:text-destructive"
    >
      {isPending ? <Loader2 className="size-4 animate-spin" /> : <X className="size-4" />}
    </Button>
  )
}
