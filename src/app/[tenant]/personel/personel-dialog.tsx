'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, Loader2, Pencil, Plus } from 'lucide-react'

import { personelEkle, personelGuncelle, type PersonelFormState } from './actions'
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
import { GunSecici } from '@/components/panel/gun-secici'
import { EMPLOYMENT_TYPES, STAFF_TYPES } from '@/lib/staff'

type Staff = {
  id: string
  first_name: string
  last_name: string
  staff_type: string
  employment_type: string
  title: string | null
  phone: string | null
  email: string | null
  national_id: string | null
  hire_date: string | null
  status: string
  off_days?: number[]
}

/** Kurumda açık alan grupları; kapalı özelliğin alanı formda yer almaz. */
export type PersonelFormOzellikleri = {
  identity: boolean
  employment: boolean
}

const STATUS_OPTS = [
  { value: 'active', label: 'Aktif' },
  { value: 'on_leave', label: 'İzinde' },
  { value: 'left', label: 'Ayrıldı' },
]

export function PersonelDialog({
  tenantSlug,
  staff,
  trigger,
  ozellikler,
}: {
  tenantSlug: string
  ozellikler: PersonelFormOzellikleri
  staff?: Staff
  trigger?: 'button' | 'icon'
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [state, setState] = useState<PersonelFormState>({})
  const [izinGunleri, setIzinGunleri] = useState<number[]>(staff?.off_days ?? [])

  const isEdit = Boolean(staff)
  const action = isEdit
    ? personelGuncelle.bind(null, tenantSlug, staff!.id)
    : personelEkle.bind(null, tenantSlug)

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
    <Dialog open={open} onOpenChange={(n) => { setOpen(n); if (n) { setState({}); setIzinGunleri(staff?.off_days ?? []) } }}>
      <DialogTrigger
        render={trigger === 'icon' ? <Button variant="ghost" size="icon-sm" aria-label="Düzenle" /> : <Button />}
      >
        {trigger === 'icon' ? (
          <Pencil className="size-4" />
        ) : (
          <>
            <Plus className="size-4" />
            Yeni Personel
          </>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Personeli düzenle' : 'Yeni personel'}</DialogTitle>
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
              <Label htmlFor="p-first">Ad *</Label>
              <Input id="p-first" name="firstName" defaultValue={staff?.first_name ?? ''} required autoFocus />
              {err('firstName')}
            </div>
            <div className="grid gap-2">
              <Label htmlFor="p-last">Soyad *</Label>
              <Input id="p-last" name="lastName" defaultValue={staff?.last_name ?? ''} required />
              {err('lastName')}
            </div>
          </div>

          <div className={ozellikler.employment ? 'grid grid-cols-2 gap-3' : 'grid gap-3'}>
            <div className="grid gap-2">
              <Label htmlFor="p-type">Görev *</Label>
              <Select name="staffType" defaultValue={staff?.staff_type ?? 'teacher'} items={Object.fromEntries(STAFF_TYPES.map((s) => [s.value, s.label]))}>
                <SelectTrigger id="p-type"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {STAFF_TYPES.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {ozellikler.employment && (
            <div className="grid gap-2">
              <Label htmlFor="p-emp">Çalışma şekli</Label>
              <Select name="employmentType" defaultValue={staff?.employment_type ?? 'full_time'} items={Object.fromEntries(EMPLOYMENT_TYPES.map((s) => [s.value, s.label]))}>
                <SelectTrigger id="p-emp"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {EMPLOYMENT_TYPES.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            )}
          </div>

          <div className="grid gap-2">
            <Label htmlFor="p-title">Ünvan / branş</Label>
            <Input id="p-title" name="title" defaultValue={staff?.title ?? ''} placeholder="Örn. Matematik Öğretmeni" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="p-phone">Telefon</Label>
              <Input id="p-phone" name="phone" type="tel" inputMode="tel" defaultValue={staff?.phone ?? ''} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="p-email">E-posta</Label>
              <Input id="p-email" name="email" type="email" defaultValue={staff?.email ?? ''} />
              {err('email')}
            </div>
          </div>

          {(ozellikler.identity || ozellikler.employment) && (
            <div className="grid grid-cols-2 gap-3">
              {ozellikler.identity && (
                <div className="grid gap-2">
                  <Label htmlFor="p-tc">T.C. Kimlik No</Label>
                  <Input id="p-tc" name="nationalId" inputMode="numeric" maxLength={11} defaultValue={staff?.national_id ?? ''} />
                  {err('nationalId')}
                </div>
              )}
              {ozellikler.employment && (
                <div className="grid gap-2">
                  <Label htmlFor="p-hire">İşe başlama</Label>
                  <Input id="p-hire" name="hireDate" type="date" defaultValue={staff?.hire_date ?? ''} />
                </div>
              )}
            </div>
          )}

          <div className="grid gap-2">
            <Label>Sabit izin günleri</Label>
            <input type="hidden" name="offDays" value={izinGunleri.join(',')} />
            <GunSecici value={izinGunleri} onChange={setIzinGunleri} ton="izin" aria-label="Sabit izin günleri" />
            <p className="text-xs text-muted-foreground">
              Her hafta çalışmadığı günler; haftalık çizelgede gri kapanır. Kurumun kapalı günleri zaten herkes için izinlidir.
            </p>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="p-status">Durum</Label>
            <Select name="status" defaultValue={staff?.status ?? 'active'} items={Object.fromEntries(STATUS_OPTS.map((s) => [s.value, s.label]))}>
              <SelectTrigger id="p-status"><SelectValue /></SelectTrigger>
              <SelectContent>
                {STATUS_OPTS.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
              </SelectContent>
            </Select>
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
