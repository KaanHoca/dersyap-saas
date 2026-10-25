'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, Loader2, Pencil } from 'lucide-react'

import { veliGuncelle, type VeliFormState } from './actions'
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

type Guardian = {
  id: string
  first_name: string
  last_name: string
  phone: string | null
  email: string | null
  occupation: string | null
  phone_alt?: string | null
}

export function VeliDialog({
  tenantSlug,
  guardian,
  ekBilgiler,
}: {
  tenantSlug: string
  guardian: Guardian
  /** students.guardian_details: ikinci telefon ve meslek alanları */
  ekBilgiler: boolean
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [state, setState] = useState<VeliFormState>({})

  const action = veliGuncelle.bind(null, tenantSlug, guardian.id)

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
      <DialogTrigger render={<Button variant="ghost" size="icon-sm" aria-label="Düzenle" />}>
        <Pencil className="size-4" />
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Veliyi düzenle</DialogTitle>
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
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="v-first">Ad *</Label>
              <Input id="v-first" name="firstName" defaultValue={guardian.first_name} required autoFocus />
              {err('firstName')}
            </div>
            <div className="grid gap-2">
              <Label htmlFor="v-last">Soyad *</Label>
              <Input id="v-last" name="lastName" defaultValue={guardian.last_name} required />
              {err('lastName')}
            </div>
          </div>
          <div className={ekBilgiler ? 'grid grid-cols-2 gap-3' : 'grid gap-3'}>
            <div className="grid gap-2">
              <Label htmlFor="v-phone">Telefon</Label>
              <Input id="v-phone" name="phone" type="tel" inputMode="tel" defaultValue={guardian.phone ?? ''} />
            </div>
            {ekBilgiler && (
              <div className="grid gap-2">
                <Label htmlFor="v-phone2">İkinci telefon</Label>
                <Input id="v-phone2" name="phoneAlt" type="tel" inputMode="tel" defaultValue={guardian.phone_alt ?? ''} />
              </div>
            )}
          </div>
          <div className="grid gap-2">
            <Label htmlFor="v-email">E-posta</Label>
            <Input id="v-email" name="email" type="email" defaultValue={guardian.email ?? ''} />
            {err('email')}
          </div>
          {ekBilgiler && (
            <div className="grid gap-2">
              <Label htmlFor="v-occ">Meslek</Label>
              <Input id="v-occ" name="occupation" defaultValue={guardian.occupation ?? ''} />
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>İptal</Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="size-4 animate-spin" />}
              Kaydet
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
