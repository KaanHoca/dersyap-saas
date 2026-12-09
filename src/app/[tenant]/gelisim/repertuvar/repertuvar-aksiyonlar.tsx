'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Eye, EyeOff, Search, Trash2 } from 'lucide-react'

import { eserDurumDegistir, repertuvarDurumGuncelle, repertuvarKaydiSil } from './actions'
import { DURUM_ETIKETLERI } from '../ortak'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

/** Öğrenci repertuvar satırının durum Select'i. */
export function DurumSecici({ tenantSlug, kayitId, durum, disabled }: {
  tenantSlug: string
  kayitId: string
  durum: string
  disabled?: boolean
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  function degistir(v: string | null) {
    if (!v || v === durum) return
    startTransition(async () => {
      const r = await repertuvarDurumGuncelle(tenantSlug, kayitId, v)
      if (r.error) toast.error(r.error)
      else { toast.success('Durum güncellendi.'); router.refresh() }
    })
  }
  return (
    <Select items={DURUM_ETIKETLERI} value={durum} onValueChange={degistir} disabled={disabled || isPending}>
      <SelectTrigger size="sm" className="w-40"><SelectValue /></SelectTrigger>
      <SelectContent>
        {Object.entries(DURUM_ETIKETLERI).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
      </SelectContent>
    </Select>
  )
}

export function RepertuvarKaydiSil({ tenantSlug, kayitId }: { tenantSlug: string; kayitId: string }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  function sil() {
    if (!window.confirm('Eser öğrencinin repertuvarından kaldırılsın mı?')) return
    startTransition(async () => {
      const r = await repertuvarKaydiSil(tenantSlug, kayitId)
      if (r.error) toast.error(r.error)
      else { toast.success('Eser kaldırıldı.'); router.refresh() }
    })
  }
  return (
    <Button size="icon-sm" variant="ghost" className="text-muted-foreground hover:text-destructive"
      onClick={sil} disabled={isPending} aria-label="Kaldır" title="Kaldır"><Trash2 className="size-4" /></Button>
  )
}

export function EserDurum({ tenantSlug, eserId, aktif }: { tenantSlug: string; eserId: string; aktif: boolean }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  function degistir() {
    startTransition(async () => {
      const r = await eserDurumDegistir(tenantSlug, eserId, !aktif)
      if (r.error) toast.error(r.error)
      else { toast.success(aktif ? 'Eser pasifleştirildi.' : 'Eser etkinleştirildi.'); router.refresh() }
    })
  }
  const etiket = aktif ? 'Pasifleştir' : 'Etkinleştir'
  return (
    <Button size="icon-sm" variant="ghost" className="text-muted-foreground" onClick={degistir}
      disabled={isPending} aria-label={etiket} title={etiket}>
      {aktif ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
    </Button>
  )
}

/** Öğrenci adı arama kutusu: GET ile ?ogrenci= parametresini yazar. */
export function OgrenciFiltre({ tenantSlug, varsayilan }: { tenantSlug: string; varsayilan: string }) {
  const router = useRouter()
  const [q, setQ] = useState(varsayilan)
  return (
    <form
      className="flex items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        const v = q.trim()
        router.push(`/${tenantSlug}/gelisim/repertuvar${v ? `?ogrenci=${encodeURIComponent(v)}` : ''}`)
      }}
    >
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Öğrenci ara…" className="w-56" />
      <Button type="submit" variant="outline" size="icon" aria-label="Ara"><Search className="size-4" /></Button>
    </form>
  )
}
