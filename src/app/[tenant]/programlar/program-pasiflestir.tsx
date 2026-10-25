'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Archive, Loader2 } from 'lucide-react'
import { toast } from 'sonner'

import { programPasiflestir } from './actions'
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

export function ProgramPasiflestir({
  tenantSlug,
  programId,
  programAdi,
}: {
  tenantSlug: string
  programId: string
  programAdi: string
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()

  function pasiflestir() {
    startTransition(async () => {
      const result = await programPasiflestir(tenantSlug, programId)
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
          <DialogTitle>{programAdi} pasifleştirilsin mi?</DialogTitle>
          <DialogDescription>
            Program yeni seçimlerde görünmez olur ama silinmez; bağlı gruplar ve
            kayıtlar korunur. Dilediğinizde tekrar etkinleştirebilirsiniz.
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
