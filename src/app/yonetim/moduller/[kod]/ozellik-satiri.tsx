'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Loader2, Pencil } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { ozellikGuncelle } from '../../actions'
import { AnahtarSatiri } from './modul-form'

type Ozellik = {
  module: string
  key: string
  name: string
  description: string
  is_active: boolean
  default_enabled: boolean
  min_plan: string | null
  sort_order: number
  /** Önkoşul özelliklerin adları. */
  dependsOn: string[]
  /** Gerekli modüllerin adları. */
  requiresModules: string[]
}

const PLAN_YOK = '__yok'

/**
 * Bir özellik satırı: platformda açık/kapalı anahtarı doğrudan kaydeder;
 * ad, açıklama, varsayılan ve en düşük plan düzenleme penceresinde.
 */
export function OzellikSatiri({ ozellik, plans }: { ozellik: Ozellik; plans: { code: string; name: string }[] }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [open, setOpen] = useState(false)
  const [kayitli, setKayitli] = useState({
    name: ozellik.name,
    description: ozellik.description,
    isActive: ozellik.is_active,
    defaultEnabled: ozellik.default_enabled,
    minPlan: ozellik.min_plan ?? PLAN_YOK,
    sort: String(ozellik.sort_order),
  })
  // Pencerede düzenlenen taslak; iptal edilince kayıtlı değere döner.
  const [f, setF] = useState(kayitli)
  const planAdi = plans.find((p) => p.code === kayitli.minPlan)?.name

  function kaydet(degisen: Partial<typeof f>, kapat = false) {
    // Anahtar kayıtlı değer üzerinden, pencere taslak üzerinden kaydeder.
    const v = { ...(kapat ? f : kayitli), ...degisen }
    startTransition(async () => {
      const r = await ozellikGuncelle({
        module: ozellik.module,
        key: ozellik.key,
        name: v.name,
        description: v.description,
        isActive: v.isActive,
        defaultEnabled: v.defaultEnabled,
        minPlan: v.minPlan === PLAN_YOK ? null : v.minPlan,
        sortOrder: Number(v.sort),
      })
      if (r.error) {
        toast.error(r.error)
        return
      }
      setKayitli(v)
      setF(v)
      if (kapat) setOpen(false)
      toast.success(`“${v.name}” güncellendi.`)
      router.refresh()
    })
  }

  const planItems = { [PLAN_YOK]: 'Tüm planlar', ...Object.fromEntries(plans.map((p) => [p.code, `${p.name} ve üstü`])) }

  return (
    <div className={cn('flex items-start gap-4 border-b p-3 last:border-0', !kayitli.isActive && 'bg-muted/30')}>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5 text-sm">
          <span className={cn('font-medium', !kayitli.isActive && 'text-muted-foreground')}>{kayitli.name}</span>
          <code className="text-[0.7rem] text-muted-foreground">{ozellik.key}</code>
          <Badge variant="outline" className="text-[0.65rem]">
            Yeni kurumda {kayitli.defaultEnabled ? 'açık' : 'kapalı'}
          </Badge>
          {planAdi && <Badge variant="outline" className="text-[0.65rem]">{planAdi} ve üstü</Badge>}
        </div>
        {kayitli.description && <p className="mt-0.5 text-xs text-muted-foreground">{kayitli.description}</p>}
        {(ozellik.dependsOn.length > 0 || ozellik.requiresModules.length > 0) && (
          <p className="mt-0.5 text-[0.7rem] text-muted-foreground">
            {ozellik.dependsOn.length > 0 && <>Önkoşul: {ozellik.dependsOn.join(', ')}. </>}
            {ozellik.requiresModules.length > 0 && <>Gerekli modül: {ozellik.requiresModules.join(', ')}.</>}
          </p>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {isPending && !open && <Loader2 className="size-4 animate-spin text-muted-foreground" />}
        <Switch
          checked={kayitli.isActive}
          disabled={isPending}
          onCheckedChange={(v) => kaydet({ isActive: v })}
          aria-label={`${ozellik.name} platformda açık`}
          title="Platformda açık"
        />
        <Dialog open={open} onOpenChange={(n) => { setOpen(n); if (!n) setF(kayitli) }}>
          <DialogTrigger render={<Button variant="ghost" size="icon-sm" aria-label="Düzenle" title="Düzenle" />}>
            <Pencil className="size-4" />
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader><DialogTitle>Özelliği düzenle</DialogTitle></DialogHeader>
            <div className="flex flex-col gap-4">
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_6rem]">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor={`o-ad-${ozellik.key}`}>Ad</Label>
                  <Input id={`o-ad-${ozellik.key}`} value={f.name} maxLength={80} onChange={(e) => setF({ ...f, name: e.target.value })} />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor={`o-sira-${ozellik.key}`}>Sıra</Label>
                  <Input id={`o-sira-${ozellik.key}`} type="number" value={f.sort} onChange={(e) => setF({ ...f, sort: e.target.value })} />
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`o-ac-${ozellik.key}`}>Açıklama</Label>
                <Textarea
                  id={`o-ac-${ozellik.key}`}
                  rows={3}
                  maxLength={500}
                  value={f.description}
                  onChange={(e) => setF({ ...f, description: e.target.value })}
                />
              </div>
              <AnahtarSatiri
                label="Platformda açık"
                checked={f.isActive}
                onChange={(v) => setF({ ...f, isActive: v })}
              />
              <AnahtarSatiri
                label="Yeni kurumda açık"
                aciklama="Kurum kendi seçimini yapmadıysa geçerli olan değer."
                checked={f.defaultEnabled}
                onChange={(v) => setF({ ...f, defaultEnabled: v })}
              />
              <div className="flex flex-col gap-1.5">
                <Label>En düşük plan</Label>
                <Select items={planItems} value={f.minPlan} onValueChange={(v) => v && setF({ ...f, minPlan: v })}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(planItems).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <DialogFooter>
                <Button type="button" variant="ghost" onClick={() => setOpen(false)}>İptal</Button>
                <Button onClick={() => kaydet({}, true)} disabled={isPending}>
                  {isPending && <Loader2 className="size-4 animate-spin" />}Kaydet
                </Button>
              </DialogFooter>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  )
}
