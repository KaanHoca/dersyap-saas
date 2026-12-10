'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Plus, Users } from 'lucide-react'

import { saatMetni, saatNo, type CizelgeDersi, type CizelgeGunu } from '@/lib/cizelge'
import { formatDate } from '@/lib/format'
import { weekdayShort } from '@/lib/schedule'
import { cn } from '@/lib/utils'
import { DersEkleDialog, type EklemeAyarlari } from './ders-ekle-dialog'

const MUSAIT_DEGIL = {
  backgroundImage:
    'repeating-linear-gradient(135deg, transparent 0 6px, color-mix(in oklab, var(--muted-foreground) 12%, transparent) 6px 7px)',
}

export function CizelgeIzgarasi({
  tenantSlug,
  ogretmen,
  gunler,
  saatler,
  dersler,
  musaitlik,
  bugun,
  ekleme,
  roomTerm,
}: {
  tenantSlug: string
  ogretmen: { id: string; ad: string }
  gunler: CizelgeGunu[]
  saatler: number[]
  dersler: CizelgeDersi[]
  musaitlik: { gun: number; bas: string; bit: string }[]
  bugun: string
  ekleme: EklemeAyarlari | null
  roomTerm: string
}) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [secim, setSecim] = useState<{ gun: number; saat: number; tarih: string | null } | null>(null)

  const hucreler = useMemo(() => {
    const m = new Map<string, CizelgeDersi[]>()
    for (const d of dersler) {
      const k = `${d.gun}-${saatNo(d.bas, 0)}`
      const list = m.get(k) ?? []
      list.push(d)
      m.set(k, list)
    }
    for (const list of m.values()) list.sort((a, b) => a.bas.localeCompare(b.bas))
    return m
  }, [dersler])

  /** Müsaitlik girilmemişse her saat müsait sayılır. */
  const musaitMi = (gun: number, saat: number) =>
    musaitlik.length === 0 ||
    musaitlik.some((m) => m.gun === gun && m.bas < saatMetni(saat + 1) && m.bit > saatMetni(saat))

  function bitti() {
    setSecim(null)
    if (searchParams.has('ogrenci')) {
      const p = new URLSearchParams(searchParams)
      p.delete('ogrenci')
      router.replace(`${pathname}${p.size ? `?${p}` : ''}`)
    }
    router.refresh()
  }

  const yerlestirme = !!ekleme?.ogrenciId

  return (
    <>
      <div className="overflow-x-auto rounded-lg border">
        <div
          className="grid min-w-[720px] text-sm"
          style={{ gridTemplateColumns: `3.75rem repeat(${gunler.length}, minmax(7.5rem, 1fr))` }}
        >
          {/* Başlık satırı */}
          <div className="sticky left-0 z-10 border-b bg-background" />
          {gunler.map((g) => (
            <div
              key={g.iso}
              className={cn(
                'border-b border-l px-2 py-2 text-center',
                g.tarih === bugun && 'bg-primary/[0.06]',
                g.tatil && 'bg-muted/60',
              )}
            >
              <div className="font-medium">
                <span className="hidden lg:inline">{g.ad}</span>
                <span className="lg:hidden">{weekdayShort(g.iso)}</span>
              </div>
              {g.tarih && <div className="text-xs text-muted-foreground tabular-nums">{formatDate(g.tarih)}</div>}
              {g.tatil && <div className="truncate text-xs font-medium text-amber-700 dark:text-amber-400">{g.tatil}</div>}
            </div>
          ))}

          {/* Saat satırları */}
          {saatler.map((saat) => (
            <div key={saat} className="contents">
              <div className="sticky left-0 z-10 border-b bg-background px-2 py-2 text-right text-xs font-medium tabular-nums text-muted-foreground">
                {saatMetni(saat)}
              </div>
              {gunler.map((g) => {
                const icerik = hucreler.get(`${g.iso}-${saat}`) ?? []
                const musait = musaitMi(g.iso, saat)
                const gecmis = g.tarih !== null && g.tarih < bugun
                const eklenebilir = !!ekleme && icerik.length === 0 && !gecmis && !g.tatil
                return (
                  <div
                    key={g.iso}
                    className={cn(
                      'group relative min-h-16 border-b border-l p-1',
                      g.tarih === bugun && 'bg-primary/[0.03]',
                      g.tatil && 'bg-muted/40',
                    )}
                    style={!musait && icerik.length === 0 ? MUSAIT_DEGIL : undefined}
                    title={!musait && icerik.length === 0 ? 'Öğretmen bu saatte müsait değil' : undefined}
                  >
                    {icerik.length > 0 ? (
                      <div className="flex flex-col gap-1">
                        {icerik.map((d) => <DersKutusu key={d.key} d={d} roomTerm={roomTerm} />)}
                      </div>
                    ) : eklenebilir ? (
                      <button
                        type="button"
                        onClick={() => setSecim({ gun: g.iso, saat, tarih: g.tarih })}
                        aria-label={`${g.ad} ${saatMetni(saat)}: ders ekle`}
                        className={cn(
                          'flex size-full min-h-14 items-center justify-center rounded-md text-xs text-muted-foreground transition',
                          yerlestirme
                            ? 'border border-dashed border-primary/40 hover:bg-primary/[0.08]'
                            : 'opacity-0 hover:bg-muted focus-visible:opacity-100 group-hover:opacity-100',
                        )}
                      >
                        <Plus className="mr-1 size-3.5" />Ekle
                      </button>
                    ) : null}
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      </div>

      {ekleme && secim && (
        <DersEkleDialog
          key={`${secim.gun}-${secim.saat}-${secim.tarih}`}
          tenantSlug={tenantSlug}
          ogretmen={ogretmen}
          secim={secim}
          ekleme={ekleme}
          bugun={bugun}
          onClose={() => setSecim(null)}
          onDone={bitti}
        />
      )}
    </>
  )
}

function DersKutusu({ d, roomTerm }: { d: CizelgeDersi; roomTerm: string }) {
  const ic = (
    <>
      <div className="flex items-center justify-between gap-1 text-[11px] tabular-nums text-muted-foreground">
        <span>{d.bas}–{d.bit}</span>
        {d.grup && (
          <span className="flex items-center gap-0.5" title={`${d.ogrenciSayisi} öğrenci`}>
            <Users className="size-3" />{d.ogrenciSayisi}
          </span>
        )}
      </div>
      <div className={cn('truncate font-medium leading-tight', d.durum === 'iptal' && 'line-through')}>{d.baslik}</div>
      {(d.bolum || d.oda) && (
        <div className="truncate text-[11px] text-muted-foreground" title={d.oda ? `${roomTerm}: ${d.oda}` : undefined}>
          {[d.bolum, d.oda].filter(Boolean).join(' · ')}
        </div>
      )}
      {d.not && (
        <div
          className={cn(
            'mt-0.5 truncate text-[11px] font-medium',
            d.durum === 'iptal' ? 'text-destructive' : d.durum === 'telafi' ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400',
          )}
        >
          {d.not}
        </div>
      )}
    </>
  )
  const sinif = cn(
    'block rounded-md border-l-[3px] bg-muted/50 px-1.5 py-1 text-xs',
    d.href && 'transition-colors hover:bg-muted',
    (d.durum === 'iptal' || d.durum === 'yapildi') && 'opacity-60',
    d.durum === 'gelecek' && 'border-dashed',
  )
  const stil = { borderLeftColor: d.renk ?? 'var(--primary)' }
  return d.href ? (
    <Link href={d.href} className={sinif} style={stil}>{ic}</Link>
  ) : (
    <div className={sinif} style={stil}>{ic}</div>
  )
}
