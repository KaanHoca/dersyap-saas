'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Check, Plus } from 'lucide-react'

import { saatMetni, saatNo, type CizelgeDersi, type CizelgeGunu } from '@/lib/cizelge'
import { formatDate } from '@/lib/format'
import { weekdayShort } from '@/lib/schedule'
import { cn } from '@/lib/utils'
import { DersEkleDialog, type EklemeAyarlari } from './ders-ekle-dialog'
import { TasimaDialog } from './tasima-dialog'

type Tasinabilir = CizelgeDersi & { tasi: NonNullable<CizelgeDersi['tasi']> }

/** Kurumun kapalı ya da öğretmenin izinli olduğu gün: hafif çizgili, sönük sütun. */
const KAPALI_ZEMIN = 'bg-muted/60'
const KAPALI_ETIKET = { kurum: 'Kurum kapalı', izin: 'İzinli' } as const

const CIZGILI = {
  backgroundImage:
    'repeating-linear-gradient(135deg, transparent 0 7px, color-mix(in oklab, var(--muted-foreground) 9%, transparent) 7px 8px)',
}
const MUSAIT_DEGIL = CIZGILI

/** Izgara çizgileri: nömorfik zeminde sönük, yalnız yön verecek kadar. */
const CIZGI = 'border-border/45'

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
  // Sürükle-bırak: kalıcı saat değişikliği (yalnız sabit programda bireysel ders).
  const [suruklenen, setSuruklenen] = useState<Tasinabilir | null>(null)
  const [uzerinde, setUzerinde] = useState<string | null>(null)
  const [tasima, setTasima] = useState<{ ders: Tasinabilir; gun: number; saat: number } | null>(null)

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
    setTasima(null)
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
      <div className="rounded-2xl bg-card p-2 shadow-md sm:p-3">
      <div className="overflow-x-auto">
        <div
          className="grid min-w-[720px] text-sm"
          style={{ gridTemplateColumns: `3.75rem repeat(${gunler.length}, minmax(0, 1fr))` }}
        >
          {/* Başlık satırı */}
          <div className={cn('sticky left-0 z-10 border-b bg-card', CIZGI)} />
          {gunler.map((g) => {
            const bugunMu = g.tarih === bugun
            return (
              <div
                key={g.iso}
                className={cn('border-b px-1 pt-1 pb-2', CIZGI, g.kapali && KAPALI_ZEMIN, g.tatil && 'bg-amber-500/[0.07]')}
                style={g.kapali ? CIZGILI : undefined}
              >
                <div
                  className={cn(
                    'mx-auto flex max-w-36 flex-col items-center rounded-xl px-2 py-1.5 text-center',
                    bugunMu && 'neu-inset-sm',
                  )}
                >
                  <div className={cn('font-medium', bugunMu && 'text-primary-accent', g.kapali && 'text-muted-foreground')}>
                    <span className="hidden lg:inline">{g.ad}</span>
                    <span className="lg:hidden">{weekdayShort(g.iso)}</span>
                  </div>
                  {g.tarih && (
                    <div className={cn('text-xs tabular-nums', bugunMu ? 'font-medium text-primary-accent' : 'text-muted-foreground')}>
                      {bugunMu ? 'Bugün' : formatDate(g.tarih)}
                    </div>
                  )}
                  {g.tatil && <div className="max-w-full truncate text-xs font-medium text-amber-700 dark:text-amber-400">{g.tatil}</div>}
                  {g.kapali && <div className="max-w-full truncate text-xs text-muted-foreground">{KAPALI_ETIKET[g.kapali]}</div>}
                </div>
              </div>
            )
          })}

          {/* Saat satırları */}
          {saatler.map((saat) => (
            <div key={saat} className="contents">
              <div className={cn('sticky left-0 z-10 h-16 border-b bg-card pt-1 pr-2.5 text-right text-xs font-medium tabular-nums text-muted-foreground', CIZGI)}>
                {saatMetni(saat)}
              </div>
              {gunler.map((g) => {
                const icerik = hucreler.get(`${g.iso}-${saat}`) ?? []
                const musait = musaitMi(g.iso, saat)
                const gecmis = g.tarih !== null && g.tarih < bugun
                const eklenebilir = !!ekleme && icerik.length === 0 && !gecmis && !g.tatil && !g.kapali
                const hucreKey = `${g.iso}-${saat}`
                const birakilabilir = !!suruklenen && eklenebilir
                return (
                  <div
                    key={g.iso}
                    onDragOver={(e) => {
                      if (!birakilabilir) return
                      e.preventDefault()
                      e.dataTransfer.dropEffect = 'move'
                      if (uzerinde !== hucreKey) setUzerinde(hucreKey)
                    }}
                    onDragLeave={() => { if (uzerinde === hucreKey) setUzerinde(null) }}
                    onDrop={(e) => {
                      if (!birakilabilir || !suruklenen) return
                      e.preventDefault()
                      setTasima({ ders: suruklenen, gun: g.iso, saat })
                      setSuruklenen(null)
                      setUzerinde(null)
                    }}
                    className={cn(
                      'group relative h-16 border-b border-l p-1',
                      CIZGI,
                      g.tarih === bugun && 'bg-primary/[0.025]',
                      g.tatil && 'bg-amber-500/[0.05]',
                      g.kapali && KAPALI_ZEMIN,
                    )}
                    style={g.kapali || (!musait && icerik.length === 0) ? MUSAIT_DEGIL : undefined}
                    title={
                      g.kapali
                        ? KAPALI_ETIKET[g.kapali]
                        : !musait && icerik.length === 0 ? 'Öğretmen bu saatte müsait değil' : undefined
                    }
                  >
                    {birakilabilir && (
                      <div
                        aria-hidden
                        className={cn(
                          'pointer-events-none absolute inset-1 rounded-lg outline-1 -outline-offset-1 outline-dashed transition-colors',
                          uzerinde === hucreKey ? 'bg-primary/[0.08] outline-primary neu-inset-sm' : 'outline-primary/35',
                        )}
                      />
                    )}
                    {icerik.length > 0 ? (
                      <div className="flex h-full flex-col gap-1">
                        {icerik.map((d) => (
                          <DersKutusu
                            key={d.key}
                            d={d}
                            roomTerm={roomTerm}
                            suruklenebilir={!!ekleme && !!d.tasi}
                            suruklenen={suruklenen?.key === d.key}
                            onSurukle={(v) => setSuruklenen(v && d.tasi ? (d as Tasinabilir) : null)}
                          />
                        ))}
                      </div>
                    ) : eklenebilir ? (
                      <button
                        type="button"
                        onClick={() => setSecim({ gun: g.iso, saat, tarih: g.tarih })}
                        aria-label={`${g.ad} ${saatMetni(saat)}: ders ekle`}
                        className={cn(
                          'flex size-full items-center justify-center rounded-lg text-xs text-muted-foreground transition outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
                          yerlestirme
                            ? 'outline-1 -outline-offset-1 outline-dashed outline-primary/40 hover:bg-primary/[0.06] hover:text-primary-accent hover:neu-inset-sm'
                            : 'opacity-0 neu-inset-sm hover:text-primary-accent focus-visible:opacity-100 group-hover:opacity-100',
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
      </div>

      {ekleme && tasima && (
        <TasimaDialog
          key={`${tasima.ders.key}-${tasima.gun}-${tasima.saat}`}
          tenantSlug={tenantSlug}
          ders={tasima.ders}
          hedef={{ gun: tasima.gun, saat: tasima.saat }}
          ogretmenId={ogretmen.id}
          secenekler={ekleme.secenekler}
          bugun={bugun}
          onClose={() => setTasima(null)}
          onDone={bitti}
        />
      )}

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

function DersKutusu({
  d,
  roomTerm,
  suruklenebilir,
  suruklenen,
  onSurukle,
}: {
  d: CizelgeDersi
  roomTerm: string
  suruklenebilir: boolean
  suruklenen: boolean
  onSurukle: (basladi: boolean) => void
}) {
  // Kartta yalnız ad ve bölüm; saat, oda, öğrenci sayısı ve not ipucunda.
  const ipucu = [
    `${d.bas}–${d.bit}`,
    d.oda && `${roomTerm}: ${d.oda}`,
    d.grup && `${d.ogrenciSayisi} öğrenci`,
    d.not,
  ].filter(Boolean).join(' · ')
  const etiket = d.durum === 'iptal' || d.durum === 'telafi' ? d.not : null
  const ic = (
    <>
      {/* Branş rengi: solda yuvarlak çubuk */}
      <span aria-hidden className="absolute inset-y-1.5 left-1 w-[3px] rounded-full bg-(--renk)" />
      <div className="flex min-w-0 items-center gap-1.5">
        <span
          className={cn(
            'truncate font-medium leading-tight',
            d.durum === 'iptal' && 'text-muted-foreground line-through decoration-muted-foreground/60',
            d.durum === 'yapildi' && 'text-foreground/80',
          )}
        >
          {d.baslik}
        </span>
        {d.durum === 'yapildi' && (
          <Check aria-label="Yapıldı" className="ml-auto size-3.5 shrink-0 text-emerald-600" strokeWidth={2.5} />
        )}
        {etiket && (
          <span
            className={cn(
              'ml-auto shrink-0 rounded-full px-1.5 py-px text-[10px] font-medium leading-tight',
              d.durum === 'iptal' ? 'bg-destructive/10 text-destructive' : 'bg-primary/15 text-primary-accent',
            )}
          >
            {etiket}
          </span>
        )}
      </div>
      {d.bolum && <div className="truncate text-[11px] leading-tight text-muted-foreground">{d.bolum}</div>}
    </>
  )
  const sinif = cn(
    'relative flex min-h-0 w-full flex-1 flex-col justify-center gap-0.5 overflow-hidden rounded-lg py-1 pr-2 pl-3 text-xs outline-none',
    'transition-[box-shadow,opacity,translate] duration-150 focus-visible:ring-2 focus-visible:ring-ring/50',
    d.durum === 'iptal'
      ? 'outline-1 -outline-offset-1 outline-dashed outline-muted-foreground/40'
      : d.durum === 'yapildi'
        ? 'shadow-2xs'
        : 'shadow-xs',
    d.href && d.durum !== 'iptal' && 'hover:-translate-y-px hover:shadow-sm active:translate-y-0 active:neu-inset-sm',
    d.durum === 'gelecek' && 'outline-1 -outline-offset-1 outline-dashed outline-(--renk)',
    suruklenebilir && 'cursor-grab active:cursor-grabbing',
    suruklenen && 'opacity-40 shadow-none',
  )
  const renk = d.renk ?? 'var(--primary)'
  const stil = {
    '--renk': renk,
    backgroundColor:
      d.durum === 'iptal' ? 'transparent' : `color-mix(in oklab, ${renk} ${d.durum === 'yapildi' ? 7 : 14}%, var(--card))`,
  } as React.CSSProperties
  const surukleme = suruklenebilir
    ? {
        draggable: true,
        title: `${ipucu}\nSaatini değiştirmek için boş bir saate sürükleyin`,
        onDragStart: (e: React.DragEvent) => {
          e.dataTransfer.effectAllowed = 'move'
          e.dataTransfer.setData('text/plain', d.key)
          onSurukle(true)
        },
        onDragEnd: () => onSurukle(false),
      }
    : {}
  return d.href ? (
    <Link href={d.href} className={sinif} style={stil} title={ipucu} {...surukleme}>{ic}</Link>
  ) : (
    <div className={sinif} style={stil} title={ipucu} {...surukleme}>{ic}</div>
  )
}
