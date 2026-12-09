'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { modulGuncelle } from '../../actions'

type Modul = {
  code: string
  name: string
  description: string
  is_core: boolean
  is_addon: boolean
  is_active: boolean
  monthly_price: number
  sort_order: number
  plans: string[]
}

/** Satır: solda başlık + açıklama, sağda anahtar. */
export function AnahtarSatiri({
  label,
  aciklama,
  checked,
  onChange,
  disabled,
}: {
  label: string
  aciklama?: string
  checked: boolean
  onChange: (v: boolean) => void
  disabled?: boolean
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <Label className="text-sm">{label}</Label>
        {aciklama && <p className="mt-0.5 text-xs text-muted-foreground">{aciklama}</p>}
      </div>
      <Switch checked={checked} onCheckedChange={onChange} disabled={disabled} aria-label={label} />
    </div>
  )
}

export function ModulForm({ modul, plans }: { modul: Modul; plans: { code: string; name: string }[] }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [f, setF] = useState({
    name: modul.name,
    description: modul.description,
    isActive: modul.is_active,
    isAddon: modul.is_addon,
    price: String(modul.monthly_price),
    sort: String(modul.sort_order),
    plans: modul.plans,
  })

  function planDegistir(code: string, on: boolean) {
    setF((p) => ({ ...p, plans: on ? [...p.plans, code] : p.plans.filter((x) => x !== code) }))
  }

  function kaydet() {
    startTransition(async () => {
      const r = await modulGuncelle({
        code: modul.code,
        name: f.name,
        description: f.description,
        isActive: f.isActive,
        isAddon: f.isAddon,
        monthlyPrice: Number(f.price.replace(',', '.')),
        sortOrder: Number(f.sort),
        plans: f.plans,
      })
      if (r.error) toast.error(r.error)
      else {
        toast.success(`“${f.name}” güncellendi.`)
        router.refresh()
      }
    })
  }

  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Modül bilgileri</CardTitle></CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_7rem]">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="m-ad">Ad</Label>
            <Input id="m-ad" value={f.name} maxLength={80} onChange={(e) => setF({ ...f, name: e.target.value })} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="m-sira">Sıra</Label>
            <Input id="m-sira" type="number" value={f.sort} onChange={(e) => setF({ ...f, sort: e.target.value })} />
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="m-aciklama">Açıklama</Label>
          <Textarea
            id="m-aciklama"
            rows={3}
            maxLength={500}
            value={f.description}
            onChange={(e) => setF({ ...f, description: e.target.value })}
          />
          <p className="text-xs text-muted-foreground">Kurumların “Plan ve Modüller” ekranında görünür.</p>
        </div>

        <AnahtarSatiri
          label="Platformda açık"
          aciklama={
            modul.is_core
              ? 'Çekirdek modül her zaman açıktır.'
              : 'Kapatınca hiçbir kurumda görünmez ve çalışmaz; kurumların seçimleri saklanır.'
          }
          checked={f.isActive}
          onChange={(v) => setF({ ...f, isActive: v })}
          disabled={modul.is_core}
        />

        {!modul.is_core && (
          <>
            <AnahtarSatiri
              label="Eklenti olarak satılır"
              aciklama="Planı dışındaki kurumlar bu modülü aylık ücretle ekleyebilir."
              checked={f.isAddon}
              onChange={(v) => setF({ ...f, isAddon: v })}
            />
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="m-fiyat">Aylık eklenti ücreti (₺)</Label>
              <Input
                id="m-fiyat"
                type="number"
                inputMode="decimal"
                min={0}
                className="w-40"
                value={f.price}
                disabled={!f.isAddon}
                onChange={(e) => setF({ ...f, price: e.target.value })}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label>Dahil olduğu planlar</Label>
              <div className="flex flex-wrap gap-4">
                {plans.map((p) => (
                  <label key={p.code} className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={f.plans.includes(p.code)}
                      onCheckedChange={(v) => planDegistir(p.code, v === true)}
                    />
                    {p.name}
                  </label>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                Plandan çıkarılan modül, o plandaki kurumlarda (eklenti ya da hediye olarak almadılarsa) hemen
                kullanılamaz olur. Plana eklenen modülü kurumlar kendi “Plan ve Modüller” ekranından açar. Deneme
                süresindeki kurumlar her modülü kullanabilir.
              </p>
            </div>
          </>
        )}

        <Button onClick={kaydet} disabled={isPending} className="self-end">
          {isPending && <Loader2 className="size-4 animate-spin" />}Kaydet
        </Button>
      </CardContent>
    </Card>
  )
}
