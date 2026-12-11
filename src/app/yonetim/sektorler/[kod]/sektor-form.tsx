'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { GunSecici } from '@/components/panel/gun-secici'
import { getModuleSettingDefs, gunleriAyikla, type SettingDef } from '@/lib/modules/settings'
import { cn } from '@/lib/utils'
import { sektorGuncelle } from '../../actions'
import { TERIMLER, kategoriEtiketi } from '../../katalog'
import { AnahtarSatiri } from '../../moduller/[kod]/modul-form'

type Sektor = {
  code: string
  name: string
  description: string
  is_active: boolean
  default_modules: string[]
  default_features: Record<string, Record<string, boolean>>
  default_settings: Record<string, Record<string, unknown>>
  terminology: Record<string, string>
}

type Modul = {
  code: string
  name: string
  description: string | null
  category: string
  is_core: boolean
  is_active: boolean
  depends_on: string[]
}

type Ozellik = {
  module: string
  key: string
  name: string
  description: string | null
  default_enabled: boolean
  is_active: boolean
}

type Deger = boolean | string | number
type OzellikSecimi = 'varsayilan' | 'acik' | 'kapali'

/** Sektör şablonu: kimlik, terimler, hazır gelen modüller ve her modülün özellik/ayar varsayılanları. */
export function SektorForm({ sektor, modules, features }: { sektor: Sektor; modules: Modul[]; features: Ozellik[] }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const coreSet = new Set(modules.filter((m) => m.is_core).map((m) => m.code))

  const [kimlik, setKimlik] = useState({
    name: sektor.name,
    description: sektor.description,
    isActive: sektor.is_active,
  })
  const [terimler, setTerimler] = useState<Record<string, string>>(sektor.terminology)
  const [secili, setSecili] = useState<Set<string>>(() => new Set([...sektor.default_modules, ...coreSet]))
  const [ozellikler, setOzellikler] = useState<Record<string, Record<string, OzellikSecimi>>>(() => {
    const out: Record<string, Record<string, OzellikSecimi>> = {}
    for (const [mod, flags] of Object.entries(sektor.default_features)) {
      out[mod] = Object.fromEntries(Object.entries(flags).map(([k, v]) => [k, v ? 'acik' : 'kapali']))
    }
    return out
  })
  const [ayarlar, setAyarlar] = useState<Record<string, Record<string, Deger>>>(() => {
    const out: Record<string, Record<string, Deger>> = {}
    for (const m of modules) {
      const defs = getModuleSettingDefs(m.code)
      if (!defs.length) continue
      const kayitli = sektor.default_settings[m.code] ?? {}
      out[m.code] = Object.fromEntries(
        defs.map((d) => [d.key, (kayitli[d.key] ?? d.default) as Deger]),
      )
    }
    return out
  })

  function modulDegistir(code: string, on: boolean) {
    setSecili((prev) => {
      const next = new Set(prev)
      if (on) {
        // Gerektirdiği modülleri zincir boyunca ekle.
        const bekleyen = [code]
        while (bekleyen.length) {
          const c = bekleyen.pop()!
          if (next.has(c) && c !== code) continue
          next.add(c)
          for (const d of modules.find((m) => m.code === c)?.depends_on ?? []) bekleyen.push(d)
        }
      } else {
        // Buna (dolaylı) bağlı modülleri de çıkar; çekirdek kalır.
        const bekleyen = [code]
        while (bekleyen.length) {
          const c = bekleyen.pop()!
          if (coreSet.has(c)) continue
          next.delete(c)
          for (const m of modules) if (next.has(m.code) && m.depends_on.includes(c)) bekleyen.push(m.code)
        }
      }
      return next
    })
  }

  function ozellikDegistir(mod: string, key: string, v: OzellikSecimi) {
    setOzellikler((prev) => ({ ...prev, [mod]: { ...(prev[mod] ?? {}), [key]: v } }))
  }

  function ayarDegistir(mod: string, key: string, v: Deger) {
    setAyarlar((prev) => ({ ...prev, [mod]: { ...(prev[mod] ?? {}), [key]: v } }))
  }

  function kaydet() {
    const mods = [...secili]
    const feats: Record<string, Record<string, boolean>> = {}
    for (const mod of mods) {
      const flags = Object.entries(ozellikler[mod] ?? {}).filter(([, v]) => v !== 'varsayilan')
      if (flags.length) feats[mod] = Object.fromEntries(flags.map(([k, v]) => [k, v === 'acik']))
    }
    const sets = Object.fromEntries(mods.filter((m) => ayarlar[m]).map((m) => [m, ayarlar[m]]))
    const terms = Object.fromEntries(
      Object.entries(terimler).map(([k, v]) => [k, v.trim()]).filter(([, v]) => v),
    )

    startTransition(async () => {
      const r = await sektorGuncelle({
        code: sektor.code,
        name: kimlik.name,
        description: kimlik.description,
        isActive: kimlik.isActive,
        modules: mods,
        features: feats,
        settings: sets,
        terminology: terms,
      })
      if (r.error) toast.error(r.error)
      else {
        toast.success(`“${kimlik.name}” şablonu kaydedildi.`)
        router.refresh()
      }
    })
  }

  return (
    <div className="flex flex-col gap-6 pb-20">
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">Sektör</CardTitle></CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="s-ad">Ad</Label>
              <Input id="s-ad" value={kimlik.name} maxLength={80} onChange={(e) => setKimlik({ ...kimlik, name: e.target.value })} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="s-ac">Açıklama</Label>
              <Textarea
                id="s-ac"
                rows={3}
                maxLength={500}
                value={kimlik.description}
                onChange={(e) => setKimlik({ ...kimlik, description: e.target.value })}
              />
            </div>
            <AnahtarSatiri
              label="Kayıtta seçilebilir"
              aciklama="Kapalıysa yeni kurum açarken listede görünmez; bu sektördeki mevcut kurumlar etkilenmez."
              checked={kimlik.isActive}
              onChange={(v) => setKimlik({ ...kimlik, isActive: v })}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Terimler</CardTitle>
            <p className="text-xs text-muted-foreground">Boş bırakılan terim genel karşılığıyla görünür.</p>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            {TERIMLER.map((t) => (
              <div key={t.key} className="flex flex-col gap-1.5">
                <Label htmlFor={`t-${t.key}`} className="text-xs text-muted-foreground">{t.label}</Label>
                <Input
                  id={`t-${t.key}`}
                  maxLength={40}
                  placeholder={`ör. ${t.ornek}`}
                  value={terimler[t.key] ?? ''}
                  onChange={(e) => setTerimler({ ...terimler, [t.key]: e.target.value })}
                />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <section className="flex flex-col gap-2">
        <div>
          <h2 className="text-base font-semibold">Hazır gelen modüller</h2>
          <p className="text-xs text-muted-foreground">
            Seçili modüller bu sektörle açılan kurumda açık gelir. Bir modül seçilince gerektirdiği modüller de
            seçilir. Özellikler için “Katalog” modülün genel varsayılanını kullanır.
          </p>
        </div>
        <div className="overflow-hidden rounded-lg border bg-background">
          {modules.map((m, i) => {
            const acik = secili.has(m.code)
            const modOzellikleri = features.filter((f) => f.module === m.code)
            const defs = getModuleSettingDefs(m.code)
            const yeniKategori = i === 0 || modules[i - 1].category !== m.category
            return (
              <div key={m.code}>
                {yeniKategori && (
                  <div className="border-b bg-muted/40 px-3 py-1.5 text-[0.7rem] font-medium tracking-wide text-muted-foreground">
                    {kategoriEtiketi(m.category).toLocaleUpperCase('tr-TR')}
                  </div>
                )}
                <div className={cn('border-b p-3 last:border-0', !m.is_active && 'opacity-60')}>
                  <label className="flex items-start gap-3">
                    <Checkbox
                      className="mt-0.5"
                      checked={acik}
                      disabled={m.is_core}
                      onCheckedChange={(v) => modulDegistir(m.code, v === true)}
                    />
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-center gap-1.5 text-sm font-medium">
                        {m.name}
                        {m.is_core && <Badge variant="outline" className="text-[0.65rem]">Çekirdek</Badge>}
                        {!m.is_active && <Badge variant="outline" className="text-[0.65rem]">Platformda kapalı</Badge>}
                      </span>
                      {m.description && <span className="block text-xs text-muted-foreground">{m.description}</span>}
                    </span>
                  </label>

                  {acik && (modOzellikleri.length > 0 || defs.length > 0) && (
                    <div className="mt-3 ml-7 grid gap-4 rounded-md border bg-muted/20 p-3 md:grid-cols-2">
                      {modOzellikleri.length > 0 && (
                        <div className="flex flex-col gap-2">
                          <div className="text-[0.7rem] font-medium tracking-wide text-muted-foreground">ÖZELLİKLER</div>
                          {modOzellikleri.map((f) => (
                            <OzellikSecici
                              key={f.key}
                              ozellik={f}
                              deger={ozellikler[m.code]?.[f.key] ?? 'varsayilan'}
                              onChange={(v) => ozellikDegistir(m.code, f.key, v)}
                            />
                          ))}
                        </div>
                      )}
                      {defs.length > 0 && (
                        <div className="flex flex-col gap-3">
                          <div className="text-[0.7rem] font-medium tracking-wide text-muted-foreground">AYARLAR</div>
                          {defs.map((d) => (
                            <AyarAlani
                              key={d.key}
                              id={`${m.code}-${d.key}`}
                              def={d}
                              deger={ayarlar[m.code]?.[d.key] ?? d.default}
                              onChange={(v) => ayarDegistir(m.code, d.key, v)}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </section>

      <div className="sticky bottom-0 -mx-4 flex justify-end border-t bg-background/95 px-4 py-3 backdrop-blur">
        <Button onClick={kaydet} disabled={isPending}>
          {isPending && <Loader2 className="size-4 animate-spin" />}Şablonu kaydet
        </Button>
      </div>
    </div>
  )
}

function OzellikSecici({
  ozellik,
  deger,
  onChange,
}: {
  ozellik: Ozellik
  deger: OzellikSecimi
  onChange: (v: OzellikSecimi) => void
}) {
  const items: Record<OzellikSecimi, string> = {
    varsayilan: `Katalog (${ozellik.default_enabled ? 'açık' : 'kapalı'})`,
    acik: 'Açık',
    kapali: 'Kapalı',
  }
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <div className={cn('text-sm', !ozellik.is_active && 'text-muted-foreground line-through')}>{ozellik.name}</div>
        {ozellik.description && <div className="line-clamp-1 text-[0.7rem] text-muted-foreground">{ozellik.description}</div>}
      </div>
      <Select items={items} value={deger} onValueChange={(v) => v && onChange(v as OzellikSecimi)}>
        <SelectTrigger size="sm" className="w-36 shrink-0"><SelectValue /></SelectTrigger>
        <SelectContent>
          {(Object.keys(items) as OzellikSecimi[]).map((k) => <SelectItem key={k} value={k}>{items[k]}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  )
}

function AyarAlani({
  id,
  def,
  deger,
  onChange,
}: {
  id: string
  def: SettingDef
  deger: Deger
  onChange: (v: Deger) => void
}) {
  if (def.type === 'boolean') {
    return (
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Label className="text-sm">{def.label}</Label>
          {def.description && <p className="text-[0.7rem] text-muted-foreground">{def.description}</p>}
        </div>
        <Switch checked={Boolean(deger)} onCheckedChange={onChange} aria-label={def.label} />
      </div>
    )
  }
  if (def.type === 'days') {
    return (
      <div className="flex flex-col gap-1">
        <Label className="text-sm">{def.label}</Label>
        <GunSecici
          value={gunleriAyikla(deger)}
          onChange={(g) => g.length > 0 && onChange(g.join(','))}
          aria-label={def.label}
        />
      </div>
    )
  }
  if (def.type === 'select') {
    const items = Object.fromEntries((def.options ?? []).map((o) => [o.value, o.label]))
    return (
      <div className="flex flex-col gap-1">
        <Label className="text-sm">{def.label}</Label>
        <Select items={items} value={String(deger)} onValueChange={(v) => v && onChange(v)}>
          <SelectTrigger size="sm" className="w-full"><SelectValue /></SelectTrigger>
          <SelectContent>
            {(def.options ?? []).map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id} className="text-sm">{def.label}</Label>
      {def.description && <p className="text-[0.7rem] text-muted-foreground">{def.description}</p>}
      <Input
        id={id}
        type={def.type === 'number' ? 'number' : 'text'}
        min={def.min}
        max={def.max}
        value={String(deger ?? '')}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  )
}
