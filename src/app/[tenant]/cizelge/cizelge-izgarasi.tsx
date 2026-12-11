'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Plus } from 'lucide-react'

import { saatMetni, saatNo, type CizelgeDersi, type CizelgeGunu } from '@/lib/cizelge'
import { formatDate } from '@/lib/format'
import { weekdayShort } from '@/lib/schedule'
import { cn } from '@/lib/utils'
import { DersEkleDialog, type EklemeAyarlari } from './ders-ekle-dialog'
import { TasimaDialog } from './tasima-dialog'

type Tasinabilir = CizelgeDersi & { tasi: NonNullable<CizelgeDersi['tasi']> }

/** Kurumun kapalı ya da öğretmenin izinli olduğu gün: gri sütun. */
const KAPALI_ZEMIN = 'bg-muted-foreground/[0.13]'
const KAPALI_ETIKET = { kurum: 'Kurum kapalı', izin: 'İzinli' } as const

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
      <div className="overflow-x-auto rounded-lg border">
        <div
          className="grid min-w-[720px] text-sm"
          style={{ gridTemplateColumns: `3.75rem repeat(${gunler.length}, minmax(0, 1fr))` }}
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
                g.kapali && KAPALI_ZEMIN,
              )}
            >
              <div className="font-medium">
                <span className="hidden lg:inline">{g.ad}</span>
                <span className="lg:hidden">{weekdayShort(g.iso)}</span>
              </div>
              {g.tarih && <div className="text-xs text-muted-foreground tabular-nums">{formatDate(g.tarih)}</div>}
              {g.tatil && <div className="truncate text-xs font-medium text-amber-700 dark:text-amber-400">{g.tatil}</div>}
              {g.kapali && <div className="truncate text-xs text-muted-foreground">{KAPALI_ETIKET[g.kapali]}</div>}
            </div>
          ))}

          {/* Saat satırları */}
          {saatler.map((saat) => (
            <div key={saat} className="contents">
              <div className="sticky left-0 z-10 h-14 border-b bg-background px-2 py-1.5 text-right text-xs font-medium tabular-nums text-muted-foreground">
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
                      'group relative h-14 overflow-hidden border-b border-l',
                      g.tarih === bugun && 'bg-primary/[0.03]',
                      g.tatil && 'bg-muted/40',
                      g.kapali && KAPALI_ZEMIN,
                      birakilabilir && 'outline-1 -outline-offset-2 outline-dashed outline-primary/30',
                      uzerinde === hucreKey && 'bg-primary/[0.12] outline-primary',
                    )}
                    style={!musait && !g.kapali && icerik.length === 0 ? MUSAIT_DEGIL : undefined}
                    title={
                      g.kapali
                        ? KAPALI_ETIKET[g.kapali]
                        : !musait && icerik.length === 0 ? 'Öğretmen bu saatte müsait değil' : undefined
                    }
                  >
                    {icerik.length > 0 ? (
                      <div className="flex h-full flex-col divide-y divide-background">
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
                          'flex size-full items-center justify-center text-xs text-muted-foreground transition',
                          yerlestirme
                            ? 'outline-1 -outline-offset-2 outline-dashed outline-primary/40 hover:bg-primary/[0.08]'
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
  const ic = (
    <>
      <div className={cn('truncate font-medium leading-tight', d.durum === 'iptal' && 'line-through')}>{d.baslik}</div>
      {d.bolum && <div className="truncate text-[11px] text-muted-foreground">{d.bolum}</div>}
    </>
  )
  const sinif = cn(
    'flex min-h-0 w-full flex-1 flex-col justify-center overflow-hidden border-l-4 px-2 text-xs',
    d.href && 'transition-[filter] hover:brightness-95',
    (d.durum === 'iptal' || d.durum === 'yapildi') && 'opacity-60',
    d.durum === 'gelecek' && 'border-dashed',
    suruklenebilir && 'cursor-grab active:cursor-grabbing',
    suruklenen && 'opacity-40',
  )
  const renk = d.renk ?? 'var(--primary)'
  const stil = { borderLeftColor: renk, backgroundColor: `color-mix(in oklab, ${renk} 16%, var(--background))` }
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
