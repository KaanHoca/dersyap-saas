'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, Loader2, Pencil, Plus } from 'lucide-react'

import { bransEkle, bransGuncelle, type BransFormState } from './actions'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { SUBJECT_COLORS } from '@/lib/subject-colors'
import { cn } from '@/lib/utils'

type Branch = { id: string; name: string; code: string | null; color: string | null }

/**
 * Branş ekleme/düzenleme dialog'u.
 *
 * Ekleme ve düzenleme aynı formu paylaşır; `subject` verilirse düzenleme
 * modudur. Gönderim useTransition ile elle yönetiliyor: server action'ı çağırıp
 * sonucu bekliyor, başarıysa dialog'u kapatıp listeyi tazeliyor. Bu, "effect
 * içinde setState" anti-pattern'ine düşmeden başarı sonrası akışı yönetmenin
 * temiz yolu.
 */
export function BransDialog({
  tenantSlug,
  subject,
  defaultColor,
  trigger,
}: {
  tenantSlug: string
  subject?: Branch
  defaultColor: string
  trigger?: 'button' | 'icon'
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [state, setState] = useState<BransFormState>({})
  const [color, setColor] = useState(subject?.color ?? defaultColor)

  const isEdit = Boolean(subject)
  const action = isEdit
    ? bransGuncelle.bind(null, tenantSlug, subject!.id)
    : bransEkle.bind(null, tenantSlug)

  function onSubmit(formData: FormData) {
    startTransition(async () => {
      const result = await action(state, formData)
      if (result.success) {
        setOpen(false)
        router.refresh()
      } else {
        setState(result)
      }
    })
  }

  function handleOpenChange(next: boolean) {
    setOpen(next)
    if (next) {
      // Her açılışta durumu ve rengi başlangıca döndür
      setState({})
      setColor(subject?.color ?? defaultColor)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          trigger === 'icon' ? (
            <Button variant="ghost" size="icon-sm" aria-label="Düzenle" />
          ) : (
            <Button />
          )
        }
      >
        {trigger === 'icon' ? (
          <Pencil className="size-4" />
        ) : (
          <>
            <Plus className="size-4" />
            Yeni Branş
          </>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Branşı düzenle' : 'Yeni branş'}</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            onSubmit(new FormData(e.currentTarget))
          }}
          className="flex flex-col gap-4"
        >
          {state.error && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertDescription>{state.error}</AlertDescription>
            </Alert>
          )}

          <div className="grid gap-2">
            <Label htmlFor="brans-name">Branş adı *</Label>
            <Input
              id="brans-name"
              name="name"
              defaultValue={subject?.name ?? ''}
              placeholder="Örn. Matematik"
              required
              autoFocus
            />
            {state.fieldErrors?.name && (
              <p className="text-xs text-destructive">{state.fieldErrors.name}</p>
            )}
          </div>

          <div className="grid gap-2">
            <Label htmlFor="brans-code">
              Kod <span className="font-normal text-muted-foreground">(isteğe bağlı)</span>
            </Label>
            <Input
              id="brans-code"
              name="code"
              defaultValue={subject?.code ?? ''}
              placeholder="MAT"
              maxLength={20}
            />
          </div>

          <div className="grid gap-2">
            <Label>Renk</Label>
            <input type="hidden" name="color" value={color} />
            <div className="flex flex-wrap gap-2">
              {SUBJECT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={cn(
                    'size-7 rounded-full border-2 transition-transform hover:scale-110',
                    color.toLowerCase() === c.toLowerCase()
                      ? 'border-foreground'
                      : 'border-transparent',
                  )}
                  style={{ backgroundColor: c }}
                  aria-label={`Renk ${c}`}
                />
              ))}
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              İptal
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="size-4 animate-spin" />}
              {isEdit ? 'Kaydet' : 'Ekle'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
