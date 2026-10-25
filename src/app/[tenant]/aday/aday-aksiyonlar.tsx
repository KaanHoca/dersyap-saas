'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { GraduationCap, Trash2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { LEAD_STATUS_OPTIONS } from '@/lib/leads'
import { adayDurumGuncelle, adayDonustur, adaySil } from './actions'

export function AdayAksiyonlar({
  tenantSlug,
  adayId,
  status,
  converted,
  canConvert,
}: {
  tenantSlug: string
  adayId: string
  status: string
  converted: boolean
  canConvert: boolean
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  const statusItems = Object.fromEntries(LEAD_STATUS_OPTIONS.map((o) => [o.value, o.label]))

  function durum(v: string | null) {
    if (!v || v === status) return
    startTransition(async () => {
      const r = await adayDurumGuncelle(tenantSlug, adayId, v)
      if (r.error) toast.error(r.error)
      else { toast.success('Durum güncellendi.'); router.refresh() }
    })
  }

  function donustur() {
    if (!window.confirm('Bu aday öğrenci kaydına dönüştürülecek. Devam edilsin mi?')) return
    startTransition(async () => {
      const r = await adayDonustur(tenantSlug, adayId)
      if (r.error) toast.error(r.error)
      else {
        toast.success('Aday öğrenciye dönüştürüldü.')
        if (r.studentId) router.push(`/${tenantSlug}/ogrenciler/${r.studentId}`)
        else router.refresh()
      }
    })
  }

  function sil() {
    if (!window.confirm('Aday arşivlensin mi?')) return
    startTransition(async () => {
      const r = await adaySil(tenantSlug, adayId)
      if (r.error) toast.error(r.error)
      else { toast.success('Aday arşivlendi.'); router.refresh() }
    })
  }

  return (
    <div className="flex items-center justify-end gap-1.5">
      <Select items={statusItems} value={status} onValueChange={durum} disabled={isPending}>
        <SelectTrigger className="h-7 w-32" aria-label="Durum"><SelectValue /></SelectTrigger>
        <SelectContent>
          {LEAD_STATUS_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
        </SelectContent>
      </Select>
      {canConvert && !converted && (
        <Button
          size="icon-sm"
          variant="ghost"
          className="text-muted-foreground hover:text-emerald-600"
          onClick={donustur}
          disabled={isPending}
          aria-label="Öğrenciye dönüştür"
          title="Öğrenciye dönüştür"
        >
          <GraduationCap className="size-4" />
        </Button>
      )}
      <Button
        size="icon-sm"
        variant="ghost"
        className="text-muted-foreground hover:text-destructive"
        onClick={sil}
        disabled={isPending}
        aria-label="Arşivle"
        title="Arşivle"
      >
        <Trash2 className="size-4" />
      </Button>
    </div>
  )
}
