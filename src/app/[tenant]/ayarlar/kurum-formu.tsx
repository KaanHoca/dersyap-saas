'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react'

import { kurumGuncelle, type AyarFormState } from './actions'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

type Tenant = {
  name: string
  legal_name: string | null
  email: string | null
  phone: string | null
  website: string | null
  tax_office: string | null
  tax_number: string | null
  address: string | null
  city: string | null
  district: string | null
}

export function KurumFormu({ tenantSlug, tenant }: { tenantSlug: string; tenant: Tenant }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [state, setState] = useState<AyarFormState>({})

  const action = kurumGuncelle.bind(null, tenantSlug)

  function onSubmit(fd: FormData) {
    startTransition(async () => {
      const r = await action(state, fd)
      setState(r)
      if (r.success) router.refresh()
    })
  }

  const err = (n: string) =>
    state.fieldErrors?.[n] ? <p className="text-xs text-destructive">{state.fieldErrors[n]}</p> : null

  return (
    <form
      onSubmit={(e) => { e.preventDefault(); onSubmit(new FormData(e.currentTarget)) }}
      className="flex flex-col gap-5"
    >
      {state.error && (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}
      {state.success && (
        <Alert>
          <CheckCircle2 className="text-emerald-600" />
          <AlertDescription>Kurum bilgileri kaydedildi.</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader><CardTitle className="text-base">Genel</CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="k-name">Kurum adı *</Label>
            <Input id="k-name" name="name" defaultValue={tenant.name} required />
            {err('name')}
          </div>
          <div className="grid gap-2">
            <Label htmlFor="k-legal">Ünvan / yasal ad</Label>
            <Input id="k-legal" name="legalName" defaultValue={tenant.legal_name ?? ''} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="k-email">E-posta</Label>
            <Input id="k-email" name="email" type="email" defaultValue={tenant.email ?? ''} />
            {err('email')}
          </div>
          <div className="grid gap-2">
            <Label htmlFor="k-phone">Telefon</Label>
            <Input id="k-phone" name="phone" type="tel" inputMode="tel" defaultValue={tenant.phone ?? ''} />
          </div>
          <div className="grid gap-2 sm:col-span-2">
            <Label htmlFor="k-web">Web sitesi</Label>
            <Input id="k-web" name="website" defaultValue={tenant.website ?? ''} placeholder="https://..." />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Fatura bilgileri</CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="k-tofc">Vergi dairesi</Label>
            <Input id="k-tofc" name="taxOffice" defaultValue={tenant.tax_office ?? ''} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="k-tno">Vergi / TC no</Label>
            <Input id="k-tno" name="taxNumber" defaultValue={tenant.tax_number ?? ''} />
          </div>
          <div className="grid gap-2 sm:col-span-2">
            <Label htmlFor="k-addr">Adres</Label>
            <Input id="k-addr" name="address" defaultValue={tenant.address ?? ''} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="k-city">İl</Label>
            <Input id="k-city" name="city" defaultValue={tenant.city ?? ''} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="k-dist">İlçe</Label>
            <Input id="k-dist" name="district" defaultValue={tenant.district ?? ''} />
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" disabled={isPending}>
          {isPending && <Loader2 className="size-4 animate-spin" />}
          Kaydet
        </Button>
      </div>
    </form>
  )
}
