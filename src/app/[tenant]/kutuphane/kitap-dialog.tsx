'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, Loader2, Pencil, Plus } from 'lucide-react'

import { kitapEkle, kitapGuncelle, type KitapFormState } from './actions'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

export type Kitap = {
  id: string
  title: string
  author: string | null
  isbn: string | null
  category: string | null
  total_copies: number
  notes: string | null
}

export function KitapDialog({ tenantSlug, kitap, trigger, showCatalog }: {
  tenantSlug: string
  /** library.catalog_details kapalıysa kategori ve ISBN alanları yok. */
  showCatalog: boolean
  kitap?: Kitap
  trigger?: 'button' | 'icon'
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [state, setState] = useState<KitapFormState>({})

  const isEdit = Boolean(kitap)
  const action = isEdit ? kitapGuncelle.bind(null, tenantSlug, kitap!.id) : kitapEkle.bind(null, tenantSlug)

  function onSubmit(fd: FormData) {
    startTransition(async () => {
      const r = await action(state, fd)
      if (r.success) { setOpen(false); router.refresh() }
      else setState(r)
    })
  }
  const err = (n: string) =>
    state.fieldErrors?.[n] ? <p className="text-xs text-destructive">{state.fieldErrors[n]}</p> : null

  return (
    <Dialog open={open} onOpenChange={(n) => { setOpen(n); if (n) setState({}) }}>
      <DialogTrigger render={trigger === 'icon' ? <Button variant="ghost" size="icon-sm" aria-label="Düzenle" /> : <Button />}>
        {trigger === 'icon' ? <Pencil className="size-4" /> : <><Plus className="size-4" />Yeni Kitap</>}
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader><DialogTitle>{isEdit ? 'Kitabı düzenle' : 'Yeni kitap'}</DialogTitle></DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); onSubmit(new FormData(e.currentTarget)) }} className="flex flex-col gap-4">
          {state.error && <Alert variant="destructive"><AlertCircle /><AlertDescription>{state.error}</AlertDescription></Alert>}
          <div className="grid gap-2">
            <Label htmlFor="k-title">Başlık *</Label>
            <Input id="k-title" name="title" defaultValue={kitap?.title ?? ''} required autoFocus />
            {err('title')}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="k-author">Yazar</Label>
              <Input id="k-author" name="author" defaultValue={kitap?.author ?? ''} />
            </div>
            {showCatalog && (
              <div className="grid gap-2">
                <Label htmlFor="k-category">Kategori</Label>
                <Input id="k-category" name="category" defaultValue={kitap?.category ?? ''} placeholder="Roman, test…" />
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            {showCatalog && (
              <div className="grid gap-2">
                <Label htmlFor="k-isbn">ISBN</Label>
                <Input id="k-isbn" name="isbn" defaultValue={kitap?.isbn ?? ''} />
                {err('isbn')}
              </div>
            )}
            <div className="grid gap-2">
              <Label htmlFor="k-copies">Kopya sayısı *</Label>
              <Input id="k-copies" name="totalCopies" type="number" min={1} defaultValue={kitap?.total_copies ?? 1} required />
              {err('totalCopies')}
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="k-notes">Not</Label>
            <Textarea id="k-notes" name="notes" rows={2} defaultValue={kitap?.notes ?? ''} />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>İptal</Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="size-4 animate-spin" />}{isEdit ? 'Kaydet' : 'Ekle'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
