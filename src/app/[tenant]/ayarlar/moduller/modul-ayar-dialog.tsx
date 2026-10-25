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
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { getModuleSettingDefs } from '@/lib/modules/settings'
import { modulAyarKaydet } from '../actions'

type Value = boolean | string | number

/**
 * Modül kişiselleştirme dialogu. Ayar tanımları registry'den gelir; her tanım
 * türüne göre uygun kontrol (anahtar/seçim/sayı/metin) ile gösterilir.
 */
export function ModulAyarDialog({
  tenantSlug,
  moduleCode,
  moduleName,
  current,
}: {
  tenantSlug: string
  moduleCode: string
  moduleName: string
  current: Record<string, unknown>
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

  if (defs.length === 0) return null

  function set(key: string, v: Value) {
    setValues((prev) => ({ ...prev, [key]: v }))
  }

  function kaydet() {
    startTransition(async () => {
      const r = await modulAyarKaydet(tenantSlug, moduleCode, values)
      if (r.error) setError(r.error)
      else { setOpen(false); toast.success('Ayarlar kaydedildi.'); router.refresh() }
    })
  }

  return (
    <Dialog open={open} onOpenChange={(n) => { setOpen(n); setError('') }}>
      <DialogTrigger render={<Button variant="ghost" size="icon-sm" aria-label="Özelleştir" title="Özelleştir" />}>
        <SlidersHorizontal className="size-4" />
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>{moduleName} — Özelleştir</DialogTitle></DialogHeader>
        <div className="flex flex-col gap-4">
          {error && (
            <div className="flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/5 p-2.5 text-sm text-destructive">
              <AlertCircle className="size-4 shrink-0" />{error}
            </div>
          )}

          {defs.map((d) => {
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
                  onChange={(e) => set(d.key, d.type === 'number' ? e.target.value : e.target.value)}
                  className="w-full"
                />
              </div>
            )
          })}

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
