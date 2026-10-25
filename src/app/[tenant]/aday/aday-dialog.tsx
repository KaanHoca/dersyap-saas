'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, Loader2, Pencil, Plus } from 'lucide-react'

import { adayEkle, adayGuncelle, type AdayFormState } from './actions'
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
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

export type Lead = {
  id: string
  full_name: string
  phone: string | null
  email: string | null
  source: string | null
  interested_program: string | null
  assigned_to: string | null
  next_action_at: string | null
  notes: string | null
}

/** Kurumda açık alan grupları; kapalı özelliğin alanı formda yer almaz. */
export type AdayFormOzellikleri = {
  assignment: boolean
  followUp: boolean
}

export function AdayDialog({
  tenantSlug,
  staffList,
  lead,
  trigger,
  defaultNextAction,
  ozellikler,
}: {
  tenantSlug: string
  ozellikler: AdayFormOzellikleri
  staffList: { id: string; full_name: string }[]
  lead?: Lead
  trigger?: 'button' | 'icon'
  defaultNextAction?: string
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [state, setState] = useState<AdayFormState>({})

  const isEdit = Boolean(lead)
  const action = isEdit
    ? adayGuncelle.bind(null, tenantSlug, lead!.id)
    : adayEkle.bind(null, tenantSlug)

  const staffItems = {
    none: 'Atanmadı',
    ...Object.fromEntries(staffList.map((s) => [s.id, s.full_name])),
  }

  function onSubmit(fd: FormData) {
    startTransition(async () => {
      const r = await action(state, fd)
      if (r.success) {
        setOpen(false)
        router.refresh()
      } else setState(r)
    })
  }

  const err = (n: string) =>
    state.fieldErrors?.[n] ? <p className="text-xs text-destructive">{state.fieldErrors[n]}</p> : null

  return (
    <Dialog open={open} onOpenChange={(n) => { setOpen(n); if (n) setState({}) }}>
      <DialogTrigger
        render={trigger === 'icon' ? <Button variant="ghost" size="icon-sm" aria-label="Düzenle" /> : <Button />}
      >
        {trigger === 'icon' ? (
          <Pencil className="size-4" />
        ) : (
          <>
            <Plus className="size-4" />
            Yeni Aday
          </>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Adayı düzenle' : 'Yeni aday'}</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => { e.preventDefault(); onSubmit(new FormData(e.currentTarget)) }}
          className="flex flex-col gap-4"
        >
          {state.error && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertDescription>{state.error}</AlertDescription>
            </Alert>
          )}

          <div className="grid gap-2">
            <Label htmlFor="a-name">Ad soyad *</Label>
            <Input id="a-name" name="fullName" defaultValue={lead?.full_name ?? ''} required autoFocus />
            {err('fullName')}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="a-phone">Telefon</Label>
              <Input id="a-phone" name="phone" type="tel" inputMode="tel" defaultValue={lead?.phone ?? ''} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="a-email">E-posta</Label>
              <Input id="a-email" name="email" type="email" defaultValue={lead?.email ?? ''} />
              {err('email')}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="a-source">Kaynak</Label>
              <Input id="a-source" name="source" defaultValue={lead?.source ?? ''} placeholder="Tavsiye, sosyal medya…" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="a-program">İlgilenilen program</Label>
              <Input id="a-program" name="interestedProgram" defaultValue={lead?.interested_program ?? ''} />
            </div>
          </div>

          {(ozellikler.assignment || ozellikler.followUp) && (
            <div className="grid grid-cols-2 gap-3">
              {ozellikler.assignment && (
                <div className="grid gap-2">
                  <Label htmlFor="a-assigned">Atanan personel</Label>
                  <Select name="assignedTo" defaultValue={lead?.assigned_to ?? 'none'} items={staffItems}>
                    <SelectTrigger id="a-assigned"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Atanmadı</SelectItem>
                      {staffList.map((s) => <SelectItem key={s.id} value={s.id}>{s.full_name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              )}
              {ozellikler.followUp && (
                <div className="grid gap-2">
                  <Label htmlFor="a-next">Sonraki aksiyon</Label>
                  <Input id="a-next" name="nextActionAt" type="date" defaultValue={lead?.next_action_at ?? defaultNextAction ?? ''} />
                </div>
              )}
            </div>
          )}

          <div className="grid gap-2">
            <Label htmlFor="a-notes">Not</Label>
            <Textarea id="a-notes" name="notes" rows={3} defaultValue={lead?.notes ?? ''} placeholder="Görüşme notları…" />
          </div>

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
