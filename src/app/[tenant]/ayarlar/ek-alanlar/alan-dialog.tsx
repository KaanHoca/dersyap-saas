'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, Loader2, Pencil, Plus } from 'lucide-react'

import { alanEkle, alanGuncelle, type AlanFormState } from './actions'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { ALAN_TIPLERI } from '../../ogrenciler/ozel-alanlar'

export type EkAlan = {
  id: string
  field_key: string
  label: string
  field_type: string
  options: string[]
  help_text: string | null
  is_required: boolean
  sort_order: number
  is_active: boolean
}

/** Etiketten makine anahtarı üretir (yalnız anahtar ASCII; etiket Türkçe kalır). */
function anahtarUret(etiket: string): string {
  const s = etiket
    .replace(/İ/g, 'i')
    .replace(/I/g, 'i')
    .toLocaleLowerCase('tr-TR')
    .replace(/ş/g, 's').replace(/ç/g, 'c').replace(/ğ/g, 'g')
    .replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ü/g, 'u')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
  const guvenli = /^[a-z]/.test(s) ? s : s ? `alan_${s}` : ''
  return guvenli.slice(0, 41).replace(/_+$/, '')
}

const TIP_ITEMS = Object.fromEntries(ALAN_TIPLERI.map((t) => [t.value, t.label]))

export function AlanDialog({ tenantSlug, alan, siradaki, trigger }: {
  tenantSlug: string
  alan?: EkAlan
  /** Yeni alan için önerilen sıra numarası. */
  siradaki?: number
  trigger?: 'button' | 'icon'
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [state, setState] = useState<AlanFormState>({})
  const [label, setLabel] = useState(alan?.label ?? '')
  const [anahtar, setAnahtar] = useState(alan?.field_key ?? '')
  const [anahtarElle, setAnahtarElle] = useState(false)
  const [tip, setTip] = useState(alan?.field_type ?? 'text')

  const isEdit = Boolean(alan)
  const action = isEdit ? alanGuncelle.bind(null, tenantSlug, alan!.id) : alanEkle.bind(null, tenantSlug)
  const secimli = tip === 'select' || tip === 'multiselect'

  function onSubmit(fd: FormData) {
    // Düzenlemede anahtar alanı devre dışı; sunucu zaten değiştirmez.
    if (isEdit) fd.set('fieldKey', alan!.field_key)
    startTransition(async () => {
      const r = await action(state, fd)
      if (r.success) { setOpen(false); router.refresh() }
      else setState(r)
    })
  }
  const err = (n: string) =>
    state.fieldErrors?.[n] ? <p className="text-xs text-destructive">{state.fieldErrors[n]}</p> : null

  return (
    <Dialog
      open={open}
      onOpenChange={(n) => {
        setOpen(n)
        if (n) {
          setState({})
          setLabel(alan?.label ?? '')
          setAnahtar(alan?.field_key ?? '')
          setAnahtarElle(false)
          setTip(alan?.field_type ?? 'text')
        }
      }}
    >
      <DialogTrigger render={trigger === 'icon' ? <Button variant="ghost" size="icon-sm" aria-label="Düzenle" /> : <Button />}>
        {trigger === 'icon' ? <Pencil className="size-4" /> : <><Plus className="size-4" />Yeni Alan</>}
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader><DialogTitle>{isEdit ? 'Alanı düzenle' : 'Yeni ek alan'}</DialogTitle></DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); onSubmit(new FormData(e.currentTarget)) }} className="flex flex-col gap-4">
          {state.error && <Alert variant="destructive"><AlertCircle /><AlertDescription>{state.error}</AlertDescription></Alert>}
          <div className="grid gap-2">
            <Label htmlFor="a-label">Etiket *</Label>
            <Input
              id="a-label"
              name="label"
              value={label}
              onChange={(e) => {
                setLabel(e.target.value)
                if (!isEdit && !anahtarElle) setAnahtar(anahtarUret(e.target.value))
              }}
              placeholder="Örn. Kan grubu"
              required
              autoFocus
            />
            {err('label')}
          </div>
          <div className="grid gap-2">
            <Label htmlFor="a-key">Anahtar *</Label>
            <Input
              id="a-key"
              name="fieldKey"
              value={anahtar}
              onChange={(e) => { setAnahtar(e.target.value); setAnahtarElle(true) }}
              disabled={isEdit}
              required
              className="font-mono"
            />
            <p className="text-xs text-muted-foreground">
              Verinin saklandığı makine adı; etiketten otomatik üretilir.
              {isEdit ? ' Kayıtlı değerler bu anahtara bağlı olduğu için değiştirilemez.' : ' Kayıttan sonra değiştirilemez.'}
            </p>
            {err('fieldKey')}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="a-type">Alan türü *</Label>
              <Select name="fieldType" value={tip} onValueChange={(v) => setTip(v ?? 'text')} items={TIP_ITEMS}>
                <SelectTrigger id="a-type"><SelectValue placeholder="Seçin" /></SelectTrigger>
                <SelectContent>
                  {ALAN_TIPLERI.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                </SelectContent>
              </Select>
              {err('fieldType')}
            </div>
            <div className="grid gap-2">
              <Label htmlFor="a-sort">Sıra</Label>
              <Input id="a-sort" name="sortOrder" type="number" min={0} defaultValue={alan?.sort_order ?? siradaki ?? 0} />
              {err('sortOrder')}
            </div>
          </div>
          {secimli && (
            <div className="grid gap-2">
              <Label htmlFor="a-options">Seçenekler *</Label>
              <Textarea
                id="a-options"
                name="options"
                rows={4}
                defaultValue={(alan?.options ?? []).join('\n')}
                placeholder={'Her satıra bir seçenek\nA Rh+\nA Rh-'}
              />
              {err('options')}
            </div>
          )}
          <div className="grid gap-2">
            <Label htmlFor="a-help">Yardım metni</Label>
            <Input id="a-help" name="helpText" defaultValue={alan?.help_text ?? ''} placeholder="Forma yazılan kısa açıklama" />
            {err('helpText')}
          </div>
          <div className="flex items-center gap-2">
            <Switch id="a-required" name="isRequired" defaultChecked={alan?.is_required ?? false} />
            <Label htmlFor="a-required" className="font-normal">Zorunlu alan</Label>
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>İptal</Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="size-4 animate-spin" />}{isEdit ? 'Kaydet' : 'Ekle'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
