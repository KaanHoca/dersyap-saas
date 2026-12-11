'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { AlertCircle, Loader2, SlidersHorizontal } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { GunSecici } from '@/components/panel/gun-secici'
import { getModuleSettingDefs, gunleriAyikla } from '@/lib/modules/settings'
import { modulYapilandir } from '../actions'

type Value = boolean | string | number

/** Modülün özellik kataloğundan bir satır + kurumun mevcut seçimi. */
export type OzellikSecimi = {
  key: string
  name: string
  description: string | null
  enabled: boolean
  /** Aynı ya da başka modüldeki önkoşul özellikler ("modül.anahtar"). */
  dependsOn: string[]
  /** Açık olmayan gerekli modüllerin adları; boş değilse özellik açılamaz. */
  missingModules: string[]
}

/**
 * Modül kişiselleştirme dialogu: üstte özellikler (aç/kapa), altta ayarlar.
 * Bir özelliğe bağlı ayar, o özellik kapalıyken gösterilmez. Aynı modül
 * içindeki bağımlılıklar burada da uygulanır: önkoşul açılır, bağımlı kapanır.
 * Asıl denetim veritabanında (set_module_config).
 */
export type ModulYapilandirmaGirdisi = {
  features?: Record<string, boolean>
  settings?: Record<string, unknown>
}

export function ModulAyarDialog({
  tenantSlug,
  moduleCode,
  moduleName,
  current,
  features,
  kaydetFn,
}: {
  tenantSlug?: string
  moduleCode: string
  moduleName: string
  current: Record<string, unknown>
  features: OzellikSecimi[]
  /** Verilirse kurum eylemi yerine bu çağrılır (platform yönetimi). */
  kaydetFn?: (input: ModulYapilandirmaGirdisi) => Promise<{ error?: string }>
}) {
  const router = useRouter()
  const defs = getModuleSettingDefs(moduleCode)
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')
  const [values, setValues] = useState<Record<string, Value>>(() => {
    const init: Record<string, Value> = {}
    for (const d of defs) {
      const v = current[d.key]
      init[d.key] = (v !== undefined && v !== null ? v : d.default) as Value
    }
    return init
  })
  const [secim, setSecim] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(features.map((f) => [f.key, f.enabled])),
  )

  if (defs.length === 0 && features.length === 0) return null

  const tamKod = (key: string) => `${moduleCode}.${key}`

  function set(key: string, v: Value) {
    setValues((prev) => ({ ...prev, [key]: v }))
  }

  function ozellikDegistir(key: string, on: boolean) {
    setSecim((prev) => {
      const next = { ...prev, [key]: on }
      if (on) {
        // Aynı modüldeki önkoşulları zincir boyunca aç.
        const bekleyen = [key]
        while (bekleyen.length) {
          const f = features.find((x) => x.key === bekleyen.pop())
          for (const dep of f?.dependsOn ?? []) {
            const depKey = dep.startsWith(`${moduleCode}.`) ? dep.slice(moduleCode.length + 1) : null
            if (depKey && !next[depKey]) {
              next[depKey] = true
              bekleyen.push(depKey)
            }
          }
        }
      } else {
        // Bu özelliğe bağımlı olanları kapat.
        const bekleyen = [key]
        while (bekleyen.length) {
          const kapanan = tamKod(bekleyen.pop()!)
          for (const f of features) {
            if (next[f.key] && f.dependsOn.includes(kapanan)) {
              next[f.key] = false
              bekleyen.push(f.key)
            }
          }
        }
      }
      return next
    })
  }

  const gorunenAyarlar = defs.filter((d) => {
    if (!d.feature) return true
    const [mod, key] = d.feature.split('.')
    return mod !== moduleCode || secim[key] !== false
  })

  function kaydet() {
    // Gerekli modülü kapalı özellikler gönderilmez: seçimleri değişmedi ve
    // açık gönderilirlerse veritabanı haklı olarak reddeder.
    const gonderilecek = Object.fromEntries(
      features.filter((f) => f.missingModules.length === 0).map((f) => [f.key, secim[f.key]]),
    )
    startTransition(async () => {
      const girdi: ModulYapilandirmaGirdisi = {
        features: Object.keys(gonderilecek).length ? gonderilecek : undefined,
        settings: defs.length ? values : undefined,
      }
      const r = kaydetFn
        ? await kaydetFn(girdi)
        : await modulYapilandir(tenantSlug ?? '', moduleCode, girdi)
      if (r.error) setError(r.error)
      else { setOpen(false); toast.success('Ayarlar kaydedildi.'); router.refresh() }
    })
  }

  return (
    <Dialog open={open} onOpenChange={(n) => { setOpen(n); setError('') }}>
      <DialogTrigger render={<Button variant="ghost" size="icon-sm" aria-label="Özelleştir" title="Özelleştir" />}>
        <SlidersHorizontal className="size-4" />
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-md">
        <DialogHeader><DialogTitle>{moduleName} — Özelleştir</DialogTitle></DialogHeader>
        <div className="flex flex-col gap-4">
          {error && (
            <div className="flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/5 p-2.5 text-sm text-destructive">
              <AlertCircle className="size-4 shrink-0" />{error}
            </div>
          )}

          {features.length > 0 && (
            <section className="flex flex-col gap-3">
              <h3 className="text-xs font-medium tracking-wide text-muted-foreground">ÖZELLİKLER</h3>
              {features.map((f) => {
                const kilitli = f.missingModules.length > 0
                return (
                  <div key={f.key} className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <Label className="text-sm">{f.name}</Label>
                      {f.description && <p className="mt-0.5 text-xs text-muted-foreground">{f.description}</p>}
                      {kilitli && (
                        <p className="mt-0.5 text-xs text-amber-600 dark:text-amber-400">
                          Önce şu modül açılmalı: {f.missingModules.join(', ')}
                        </p>
                      )}
                    </div>
                    <Switch
                      checked={!kilitli && Boolean(secim[f.key])}
                      onCheckedChange={(v) => ozellikDegistir(f.key, v)}
                      disabled={kilitli}
                      aria-label={f.name}
                    />
                  </div>
                )
              })}
            </section>
          )}

          {features.length > 0 && gorunenAyarlar.length > 0 && <Separator />}

          {gorunenAyarlar.length > 0 && (
            <section className="flex flex-col gap-4">
              {features.length > 0 && (
                <h3 className="text-xs font-medium tracking-wide text-muted-foreground">AYARLAR</h3>
              )}
              {gorunenAyarlar.map((d) => {
                if (d.type === 'boolean') {
                  return (
                    <div key={d.key} className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <Label className="text-sm">{d.label}</Label>
                        {d.description && <p className="mt-0.5 text-xs text-muted-foreground">{d.description}</p>}
                      </div>
                      <Switch
                        checked={Boolean(values[d.key])}
                        onCheckedChange={(v) => set(d.key, v)}
                        aria-label={d.label}
                      />
                    </div>
                  )
                }
                if (d.type === 'days') {
                  return (
                    <div key={d.key} className="flex flex-col gap-1.5">
                      <Label className="text-sm">{d.label}</Label>
                      {d.description && <p className="text-xs text-muted-foreground">{d.description}</p>}
                      <GunSecici
                        value={gunleriAyikla(values[d.key])}
                        onChange={(g) => g.length > 0 && set(d.key, g.join(','))}
                        aria-label={d.label}
                      />
                    </div>
                  )
                }
                if (d.type === 'select') {
                  const items = Object.fromEntries((d.options ?? []).map((o) => [o.value, o.label]))
                  return (
                    <div key={d.key} className="flex flex-col gap-1.5">
                      <Label className="text-sm">{d.label}</Label>
                      {d.description && <p className="text-xs text-muted-foreground">{d.description}</p>}
                      <Select items={items} value={String(values[d.key])} onValueChange={(v) => v && set(d.key, v)}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {(d.options ?? []).map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  )
                }
                // number / text
                return (
                  <div key={d.key} className="flex flex-col gap-1.5">
                    <Label htmlFor={`s-${d.key}`} className="text-sm">{d.label}</Label>
                    {d.description && <p className="text-xs text-muted-foreground">{d.description}</p>}
                    <Input
                      id={`s-${d.key}`}
                      type={d.type === 'number' ? 'number' : 'text'}
                      min={d.min}
                      max={d.max}
                      value={String(values[d.key] ?? '')}
                      onChange={(e) => set(d.key, e.target.value)}
                      className="w-full"
                    />
                  </div>
                )
              })}
            </section>
          )}

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>İptal</Button>
            <Button onClick={kaydet} disabled={isPending}>
              {isPending && <Loader2 className="size-4 animate-spin" />}Kaydet
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}
