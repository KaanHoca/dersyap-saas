'use client'

import Link from 'next/link'
import { Check, GraduationCap } from 'lucide-react'

import type { Adim } from '@/lib/onboarding'
import { cn } from '@/lib/utils'
import { useAdimGecisi, type SihirbazVerisi } from './ortak'
import { IhtiyacAdimi } from './ihtiyac-adimi'
import { BranslarAdimi, DersliklerAdimi, OgretmenlerAdimi, UcretlerAdimi } from './veri-adimlari'
import { BittiAdimi } from './bitti-adimi'

export function Sihirbaz({
  adimlar,
  aktifAdim,
  veri,
  tenantType,
}: {
  adimlar: Adim[]
  aktifAdim: string
  veri: SihirbazVerisi
  tenantType: string
}) {
  const index = Math.max(0, adimlar.findIndex((a) => a.id === aktifAdim))
  const adim = adimlar[index]
  const onceki = index > 0 ? adimlar[index - 1].id : null
  const sonraki = index < adimlar.length - 1 ? adimlar[index + 1].id : null
  const { git } = useAdimGecisi(veri.slug)

  return (
    <div className="flex min-h-svh flex-col bg-muted/20">
      <header className="border-b bg-background">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <GraduationCap className="size-5" />
            </span>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold">{veri.kurumAdi}</div>
              <div className="text-xs text-muted-foreground">Kurulum · {index + 1}/{adimlar.length}</div>
            </div>
          </div>
          <Link href={`/${veri.slug}`} className="shrink-0 text-sm text-muted-foreground hover:text-foreground">
            Sonra devam et
          </Link>
        </div>
        <div className="h-1 bg-muted">
          <div className="h-full bg-primary transition-all" style={{ width: `${((index + 1) / adimlar.length) * 100}%` }} />
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-5xl flex-1 gap-6 px-4 py-6 md:grid-cols-[13rem_minmax(0,1fr)]">
        <nav className="hidden flex-col gap-0.5 md:flex" aria-label="Kurulum adımları">
          {adimlar.map((a, i) => {
            const gecildi = i < index
            const aktif = i === index
            return (
              <button
                key={a.id}
                type="button"
                onClick={() => i !== index && git(a.id)}
                className={cn(
                  'flex items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-sm transition-colors',
                  aktif ? 'bg-background font-medium shadow-sm ring-1 ring-border' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <span
                  className={cn(
                    'flex size-5 shrink-0 items-center justify-center rounded-full border text-[0.65rem] tabular-nums',
                    gecildi && 'border-primary bg-primary text-primary-foreground',
                    aktif && 'border-primary text-primary-accent',
                  )}
                >
                  {gecildi ? <Check className="size-3" /> : i + 1}
                </span>
                {a.baslik}
              </button>
            )
          })}
        </nav>

        <main className="min-w-0">
          {adim.tur === 'ihtiyac' && (
            <IhtiyacAdimi
              key={adim.id}
              slug={veri.slug}
              tenantType={tenantType}
              sayfaId={adim.id}
              cevaplar={veri.cevaplar}
              onceki={onceki}
              sonraki={sonraki ?? 'bitti'}
            />
          )}
          {adim.id === 'branslar' && <BranslarAdimi veri={veri} onceki={onceki} sonraki={sonraki} />}
          {adim.id === 'derslikler' && <DersliklerAdimi veri={veri} onceki={onceki} sonraki={sonraki} />}
          {adim.id === 'ogretmenler' && <OgretmenlerAdimi veri={veri} onceki={onceki} sonraki={sonraki} />}
          {adim.id === 'ucretler' && <UcretlerAdimi veri={veri} onceki={onceki} sonraki={sonraki} />}
          {adim.tur === 'bitti' && <BittiAdimi veri={veri} onceki={onceki} />}
        </main>
      </div>
    </div>
  )
}
