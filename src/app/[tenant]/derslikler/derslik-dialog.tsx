'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, Loader2, Pencil, Plus } from 'lucide-react'

import { derslikEkle, derslikGuncelle, type DerslikFormState } from './actions'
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

type Branch = { id: string; name: string }
type Classroom = { id: string; name: string; capacity: number | null; branch_id: string | null; equipment?: string[] }

export function DerslikDialog({
  tenantSlug,
  branches,
  classroom,
  trigger,
  donanimAcik = false,
}: {
  tenantSlug: string
  donanimAcik?: boolean
  branches: Branch[]
  classroom?: Classroom
  trigger?: 'button' | 'icon'
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [state, setState] = useState<DerslikFormState>({})

  const isEdit = Boolean(classroom)
  const action = isEdit
    ? derslikGuncelle.bind(null, tenantSlug, classroom!.id)
    : derslikEkle.bind(null, tenantSlug)

  function onSubmit(fd: FormData) {
    startTransition(async () => {
      const r = await action(state, fd)
      if (r.success) {
        setOpen(false)
        router.refresh()
      } else setState(r)
    })
  }

  return (
    <Dialog open={open} onOpenChange={(n) => { setOpen(n); if (n) setState({}) }}>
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
            Yeni Derslik
          </>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Dersliği düzenle' : 'Yeni derslik'}</DialogTitle>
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
            <Label htmlFor="d-name">Derslik adı *</Label>
            <Input id="d-name" name="name" defaultValue={classroom?.name ?? ''} placeholder="Örn. A-101" required autoFocus />
            {state.fieldErrors?.name && <p className="text-xs text-destructive">{state.fieldErrors.name}</p>}
          </div>
          <div className="grid gap-2">
            <Label htmlFor="d-cap">
              Kapasite <span className="font-normal text-muted-foreground">(isteğe bağlı)</span>
            </Label>
            <Input id="d-cap" name="capacity" type="number" inputMode="numeric" min={1} defaultValue={classroom?.capacity ?? ''} />
          </div>
          {donanimAcik && (
            <div className="grid gap-2">
              <Label htmlFor="d-equip">
                Donanım <span className="font-normal text-muted-foreground">(virgülle ayırın)</span>
              </Label>
              <Input
                id="d-equip"
                name="equipment"
                defaultValue={(classroom?.equipment ?? []).join(', ')}
                placeholder="Örn. Piyano, Davul seti"
              />
              {state.fieldErrors?.equipment && <p className="text-xs text-destructive">{state.fieldErrors.equipment}</p>}
            </div>
          )}
          {branches.length > 1 && (
            <div className="grid gap-2">
              <Label htmlFor="d-branch">Şube</Label>
              <Select
                name="branchId"
                defaultValue={classroom?.branch_id ?? ''}
                items={Object.fromEntries(branches.map((b) => [b.id, b.name]))}
              >
                <SelectTrigger id="d-branch">
                  <SelectValue placeholder="Seçin" />
                </SelectTrigger>
                <SelectContent>
                  {branches.map((b) => (
                    <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>İptal</Button>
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
