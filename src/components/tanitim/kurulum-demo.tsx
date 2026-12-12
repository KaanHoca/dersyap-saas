'use client'

import { useState } from 'react'
import { Check } from 'lucide-react'

import { cn } from '@/lib/utils'

/*
 * Kurulum sihirbazının "Ücret ve ödeme" sorusunun etkileşimli kopyası.
 * Seçenek metinleri ve etkileri src/lib/onboarding/sektorler/muzik-kursu.ts ile aynı.
 */

type Secenek = 'paket' | 'aylik' | 'ders_basi'

const SECENEKLER: { value: Secenek; label: string; aciklama: string }[] = [
  { value: 'paket', label: 'Ders paketi', aciklama: 'Ör. 4 ya da 8 derslik paket; her derste paketten bir hak düşer.' },
  { value: 'aylik', label: 'Aylık sabit ücret', aciklama: 'Her ay aynı ücret, ders sayısından bağımsız.' },
  { value: 'ders_basi', label: 'Her ders ayrı ücret', aciklama: 'Gelinen her ders için ayrı ücret.' },
]

export function KurulumDemo() {
  const [secili, setSecili] = useState<Secenek[]>(['paket'])

  function degistir(v: Secenek) {
    setSecili((onceki) => {
      if (onceki.includes(v)) return onceki.length > 1 ? onceki.filter((x) => x !== v) : onceki
      return [...onceki, v]
    })
  }

  const paketli = secili.includes('paket') || secili.includes('ders_basi')
  const sonuclar = [
    secili.includes('paket') && 'Ders Paketleri ekranı açılır; satılan paketin kalan hakkı her derste düşer.',
    secili.includes('ders_basi') && 'Ders hesapları açılır; yoklaması alınan her ders veli hesabına yazılır.',
    secili.includes('aylik') && 'Programlarda aylık ücret alanı açılır; ödeme planını taksitlere bölebilirsiniz.',
    paketli && 'Sıradaki soru: öğrenci derse gelmezse ya da geç iptal ederse ders düşsün mü?',
  ].filter(Boolean) as string[]

  return (
    <div className="rounded-2xl border bg-card p-5 shadow-xl sm:p-6">
      <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
        <span>Kurulum</span>
        <span className="tabular-nums">3 / 6</span>
      </div>
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-muted">
        <div className="h-full w-1/2 rounded-full bg-primary-accent" />
      </div>

      <fieldset className="mt-5">
        <legend className="font-display text-lg font-semibold tracking-tight">Ders ücretini nasıl alıyorsunuz?</legend>
        <p className="text-sm text-muted-foreground">Birden fazla seçebilirsiniz.</p>
        <div className="mt-4 flex flex-col gap-2">
          {SECENEKLER.map((s) => {
            const acik = secili.includes(s.value)
            return (
              <label
                key={s.value}
                className={cn(
                  'flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring',
                  acik ? 'border-primary-border bg-accent/50' : 'hover:bg-muted/50',
                )}
              >
                <input type="checkbox" className="sr-only" checked={acik} onChange={() => degistir(s.value)} />
                <span
                  aria-hidden
                  className={cn(
                    'mt-0.5 flex size-4.5 shrink-0 items-center justify-center rounded-[5px] border transition-colors',
                    acik ? 'border-primary-accent bg-primary-accent text-white' : 'border-foreground/25 bg-background',
                  )}
                >
                  {acik && <Check className="size-3" strokeWidth={3} />}
                </span>
                <span>
                  <span className="block text-sm font-medium">{s.label}</span>
                  <span className="block text-sm text-muted-foreground">{s.aciklama}</span>
                </span>
              </label>
            )
          })}
        </div>
      </fieldset>

      <div className="mt-5 rounded-xl bg-muted/60 p-4" aria-live="polite">
        <p className="text-xs font-medium text-muted-foreground">Bu cevapla</p>
        <ul className="mt-2 flex flex-col gap-1.5 text-sm">
          {sonuclar.map((s) => (
            <li key={s} className="flex gap-2">
              <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-primary-accent" />
              {s}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
