'use client'

import { useState, useTransition } from 'react'
import { Archive, Loader2 } from 'lucide-react'
import { toast } from 'sonner'

import { ogrenciArsivle } from '../actions'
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

/**
 * Öğrenciyi arşivleme onayı.
 *
 * "Sil" yerine "Arşivle" deniyor çünkü kayıt gerçekten silinmiyor: mali geçmiş,
 * yoklama ve sözleşmeler öğrenciye bağlı, kaydı silmek geçmişi de siler. Onay
 * penceresi shadcn Dialog ile — window.confirm tarayıcıyı kilitler.
 */
export function OgrenciArsivle({
  tenantSlug,
  ogrenciId,
  ogrenciAdi,
}: {
  tenantSlug: string
  ogrenciId: string
  ogrenciAdi: string
}) {
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()

  function arsivle() {
    startTransition(async () => {
      const result = await ogrenciArsivle(tenantSlug, ogrenciId)
      // Başarılıysa action redirect eder; buraya yalnızca hata dönerse gelinir.
      if (result?.error) {
        toast.error(result.error)
        setOpen(false)
      }
    })
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button variant="ghost" size="sm" className="text-destructive" />
        }
      >
        <Archive className="size-4" />
        Arşivle
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{ogrenciAdi} arşivlensin mi?</DialogTitle>
          <DialogDescription>
            Kayıt listeden kaldırılır ama silinmez; mali geçmiş, yoklama ve
            sözleşmeler korunur. Dilediğinizde geri alabilirsiniz.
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
