'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Check } from 'lucide-react'

import { sihirbazFor, soruGorunur, type Cevap, type Cevaplar, type Soru } from '@/lib/onboarding'
import { cn } from '@/lib/utils'
import { ihtiyacKaydet } from './actions'
import { AdimAlti, useAdimGecisi } from './ortak'

/** Bir ihtiyaç sayfası: sorular kart seçenekleriyle; “Devam” cevapları kuruma uygular. */
export function IhtiyacAdimi({
  slug,
  tenantType,
  sayfaId,
  cevaplar: ilk,
  onceki,
  sonraki,
}: {
  slug: string
  tenantType: string
  sayfaId: string
  cevaplar: Cevaplar
  onceki: string | null
  sonraki: string
}) {
  const router = useRouter()
  const sayfa = sihirbazFor(tenantType).ihtiyaclar.find((p) => p.id === sayfaId)
  const [cevaplar, setCevaplar] = useState<Cevaplar>(ilk)
  const [isPending, startTransition] = useTransition()
  const { git, isPending: geriGidiyor } = useAdimGecisi(slug)

  if (!sayfa) return null
  const gorunen = sayfa.sorular.filter((s) => soruGorunur(s, cevaplar))

  function sec(soru: Soru, deger: string) {
    setCevaplar((c) => {
      if (soru.tur === 'tek') return { ...c, [soru.id]: deger }
      const mevcut = Array.isArray(c[soru.id]) ? (c[soru.id] as string[]) : []
      const yeni = mevcut.includes(deger) ? mevcut.filter((x) => x !== deger) : [...mevcut, deger]
      return { ...c, [soru.id]: yeni }
    })
  }

  function devam() {
    const gonderilecek: Record<string, Cevap> = Object.fromEntries(gorunen.map((s) => [s.id, cevaplar[s.id]]))
    startTransition(async () => {
      const r = await ihtiyacKaydet(slug, sayfaId, gonderilecek, sonraki)
      if (r.error) {
        toast.error(r.error)
        return
      }
      router.push(`/kurulum/${slug}?adim=${sonraki}`)
    })
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">{sayfa.baslik}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{sayfa.aciklama}</p>
      </div>

      {gorunen.map((soru) => {
        const deger = cevaplar[soru.id]
        return (
          <section key={soru.id} className="flex flex-col gap-2.5">
            <div>
              <h2 className="text-sm font-medium">{soru.baslik}</h2>
              {soru.aciklama && <p className="text-xs text-muted-foreground">{soru.aciklama}</p>}
            </div>
            <div className={cn('grid gap-2', soru.secenekler.length > 2 && 'sm:grid-cols-2')}>
              {soru.secenekler.map((o) => {
                const secili = Array.isArray(deger) ? deger.includes(o.value) : deger === o.value
                return (
                  <button
                    key={o.value}
                    type="button"
                    role={soru.tur === 'tek' ? 'radio' : 'checkbox'}
                    aria-checked={secili}
                    onClick={() => sec(soru, o.value)}
                    className={cn(
                      'flex items-start gap-3 rounded-lg bg-background p-3 text-left transition-colors shadow-xs',
                      'hover:border-primary/50',
                      secili && 'border-primary ring-1 ring-primary',
                    )}
                  >
                    <span
                      className={cn(
                        'mt-0.5 flex size-4 shrink-0 items-center justify-center border',
                        soru.tur === 'tek' ? 'rounded-full' : 'rounded-[4px]',
                        secili && 'border-primary bg-primary text-primary-foreground',
                      )}
                    >
                      {secili && <Check className="size-3" />}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-medium">{o.label}</span>
                      {o.aciklama && <span className="mt-0.5 block text-xs text-muted-foreground">{o.aciklama}</span>}
                    </span>
                  </button>
                )
              })}
            </div>
          </section>
        )
      })}

      <AdimAlti
        onceki={onceki ? () => git(onceki) : undefined}
        devam={devam}
        bekliyor={isPending || geriGidiyor}
        not="Seçimlerinizi sonradan Ayarlar → Plan ve Modüller’den değiştirebilirsiniz."
      />
    </div>
  )
}
