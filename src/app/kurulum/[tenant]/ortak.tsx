'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import type { Cevaplar, PaketOnerisi } from '@/lib/onboarding'
import { adimKaydet } from './actions'

export type SihirbazVerisi = {
  slug: string
  kurumAdi: string
  tamamlandi: boolean
  terimler: { brans: string; derslik: string; program: string }
  cevaplar: Cevaplar
  oneriler: { branslar: string[]; derslikler: string[]; paketler: PaketOnerisi[] }
  ozellikler: {
    paketler: boolean
    /** Ders başı ücret (lesson_packages.pay_per_lesson). */
    dersBasi: boolean
    paketSuresi: boolean
    programUcreti: boolean
    /** Öğretmen başına seçilebilecek ödeme türleri (boşsa hak ediş kapalı); ilki öntanımlı. */
    odemeTurleri: string[]
    branslar: boolean
  }
  branslar: { id: string; name: string }[]
  derslikler: { id: string; name: string; capacity: number | null }[]
  ogretmenler: { id: string; ad: string; telefon: string | null; izinGunleri: number[]; ucret: number | null; ucretTuru: string | null }[]
  paketler: { id: string; name: string; lessonCount: number; sessionMinutes: number | null; price: number | null }[]
  programlar: { id: string; name: string; sessionMinutes: number | null; fee: number | null }[]
  /** Kurumun standart ders ücreti (ders başı ücretli kurumda); yoksa null. */
  standartUcret: number | null
  moduller: string[]
}

/** Adım geçişleri: durumu kaydeder ve URL'yi günceller (sayfa sunucuda yeniden hesaplanır). */
export function useAdimGecisi(slug: string) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  function git(id: string, kaydet = true) {
    startTransition(async () => {
      if (kaydet) {
        const r = await adimKaydet(slug, id)
        if (r.error) {
          toast.error(r.error)
          return
        }
      }
      router.push(`/kurulum/${slug}?adim=${id}`)
    })
  }
  return { git, isPending }
}

/** Adımların altındaki Geri / Devam çubuğu. */
export function AdimAlti({
  onceki,
  devam,
  bekliyor,
  devamEtiketi = 'Devam',
  not,
}: {
  onceki?: () => void
  devam: () => void
  bekliyor: boolean
  devamEtiketi?: string
  not?: string
}) {
  return (
    <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs text-muted-foreground">{not}</p>
      <div className="flex shrink-0 gap-2 self-end">
        {onceki && (
          <Button type="button" variant="ghost" onClick={onceki} disabled={bekliyor}>
            Geri
          </Button>
        )}
        <Button type="button" onClick={devam} disabled={bekliyor}>
          {bekliyor && <Loader2 className="size-4 animate-spin" />}
          {devamEtiketi}
        </Button>
      </div>
    </div>
  )
}
