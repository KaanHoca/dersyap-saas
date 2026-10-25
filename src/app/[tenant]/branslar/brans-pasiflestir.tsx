'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Archive, Loader2 } from 'lucide-react'
import { toast } from 'sonner'

import { bransPasiflestir } from './actions'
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

export function BransPasiflestir({
  tenantSlug,
  bransId,
  bransAdi,
}: {
  tenantSlug: string
  bransId: string
  bransAdi: string
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()

  function pasiflestir() {
    startTransition(async () => {
      const result = await bransPasiflestir(tenantSlug, bransId)
      if (result?.error) {
        toast.error(result.error)
      } else {
        setOpen(false)
        router.refresh()
      }
    })
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={<Button variant="ghost" size="icon-sm" aria-label="Pasifleştir" />}
      >
        <Archive className="size-4 text-muted-foreground" />
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{bransAdi} pasifleştirilsin mi?</DialogTitle>
          <DialogDescription>
            Branş yeni seçimlerde görünmez olur ama silinmez; bağlı program ve
            gruplar korunur. Dilediğinizde tekrar etkinleştirebilirsiniz.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)} disabled={isPending}>
            Vazgeç
          </Button>
          <Button variant="destructive" onClick={pasiflestir} disabled={isPending}>
            {isPending && <Loader2 className="size-4 animate-spin" />}
            Pasifleştir
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
