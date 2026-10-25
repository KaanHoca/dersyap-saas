'use client'

import { useState, useTransition } from 'react'
import { Archive, Loader2 } from 'lucide-react'
import { toast } from 'sonner'

import { grupArsivle } from '../actions'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'

export function GrupArsivle({
  tenantSlug,
  grupId,
  grupAdi,
}: {
  tenantSlug: string
  grupId: string
  grupAdi: string
}) {
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()

  function arsivle() {
    startTransition(async () => {
      const r = await grupArsivle(tenantSlug, grupId)
      if (r?.error) {
        toast.error(r.error)
        setOpen(false)
      }
    })
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="ghost" size="sm" className="text-destructive" />}>
        <Archive className="size-4" />
        Arşivle
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{grupAdi} arşivlensin mi?</DialogTitle>
          <DialogDescription>
            Grup listeden kaldırılır ama silinmez; kayıtlı öğrenciler, yoklama ve
            geçmiş korunur.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)} disabled={isPending}>
            Vazgeç
          </Button>
          <Button variant="destructive" onClick={arsivle} disabled={isPending}>
            {isPending && <Loader2 className="size-4 animate-spin" />}
            Arşivle
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
