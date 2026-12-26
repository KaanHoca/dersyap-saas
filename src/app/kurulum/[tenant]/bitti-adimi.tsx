'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { ArrowRight, CalendarPlus, LayoutDashboard, Loader2, PartyPopper, UserPlus } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { cogul } from '@/lib/onboarding'
import { kurulumuTamamla } from './actions'
import { useAdimGecisi, type SihirbazVerisi } from './ortak'

/** Son adım: özet, sonraki işler; seçilen yere giderken kurulum tamamlandı sayılır. */
export function BittiAdimi({ veri, onceki }: { veri: SihirbazVerisi; onceki: string | null }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const { git } = useAdimGecisi(veri.slug)

  function tamamla(hedef: string) {
    startTransition(async () => {
      const r = await kurulumuTamamla(veri.slug)
      if (r.error) {
        toast.error(r.error)
        return
      }
      router.push(hedef)
    })
  }

  const ozet = [
    { sayi: veri.branslar.length, etiket: cogul(veri.terimler.brans) },
    { sayi: veri.derslikler.length, etiket: cogul(veri.terimler.derslik) },
    { sayi: veri.ogretmenler.length, etiket: 'Öğretmen' },
    ...(veri.ozellikler.paketler ? [{ sayi: veri.paketler.length, etiket: 'Paket' }] : []),
    ...(veri.ozellikler.programUcreti ? [{ sayi: veri.programlar.length, etiket: cogul(veri.terimler.program) }] : []),
  ]

  const sonrakiIsler = [
    { ikon: UserPlus, baslik: 'İlk öğrencinizi ekleyin', aciklama: 'Kaydettikten sonra öğretmenin çizelgesinde boş bir saate yerleştirin.', hedef: `/${veri.slug}/ogrenciler/yeni` },
    { ikon: CalendarPlus, baslik: 'Haftalık çizelge', aciklama: 'Öğretmenlerin haftası gün ve saat kutucuklarıyla; boş saate tıklayıp öğrenci yerleştirin.', hedef: `/${veri.slug}/cizelge` },
    { ikon: LayoutDashboard, baslik: 'Panele gidin', aciklama: 'Genel bakış ve tüm modüller.', hedef: `/${veri.slug}` },
  ]

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary-accent">
          <PartyPopper className="size-5" />
        </span>
        <div>
          <h1 className="text-2xl font-semibold">Kurumunuz hazır</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Seçimlerinize göre {veri.moduller.length} modül açıldı. Eksik kalanları panelden istediğiniz zaman ekleyebilirsiniz.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {ozet.map((o) => (
          <div key={o.etiket} className="rounded-lg bg-background p-3 shadow-xs">
            <div className="text-xl font-semibold tabular-nums">{o.sayi}</div>
            <div className="text-xs text-muted-foreground">{o.etiket}</div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {veri.moduller.map((m) => (
          <span key={m} className="rounded-full border bg-background px-2.5 py-0.5 text-xs text-muted-foreground">{m}</span>
        ))}
      </div>

      <div className="flex flex-col gap-2">
        <h2 className="text-sm font-medium">Sırada ne var?</h2>
        {sonrakiIsler.map((s) => (
          <button
            key={s.hedef}
            type="button"
            disabled={isPending}
            onClick={() => tamamla(s.hedef)}
            className="flex items-center gap-3 rounded-lg bg-background p-3 text-left transition-colors hover:border-primary/50 disabled:opacity-60 shadow-xs"
          >
            <s.ikon className="size-5 shrink-0 text-primary-accent" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">{s.baslik}</span>
              <span className="block text-xs text-muted-foreground">{s.aciklama}</span>
            </span>
            {isPending ? <Loader2 className="size-4 animate-spin text-muted-foreground" /> : <ArrowRight className="size-4 text-muted-foreground" />}
          </button>
        ))}
      </div>

      {onceki && (
        <div className="border-t pt-4">
          <Button type="button" variant="ghost" onClick={() => git(onceki)} disabled={isPending}>Geri</Button>
        </div>
      )}
    </div>
  )
}
