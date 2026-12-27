'use client'

import { useState } from 'react'
import { Check, Plus, X } from 'lucide-react'

import { cn } from '@/lib/utils'

/*
 * Ana sayfadaki canlı çizelge örneği. Uygulamadaki Haftalık Çizelge'nin
 * (gün × saat, öğretmen seçimi, kapalı/izinli gün sütunları) sadeleştirilmiş,
 * veritabanına bağlanmayan bir kopyası. Ziyaretçi boş saate ders ekler,
 * derse dokunarak yoklama işaretler; alttaki özet buna göre hesaplanır.
 */

type Durum = 'planli' | 'geldi' | 'gelmedi'
type Brans = 'piyano' | 'solfej' | 'gitar' | 'ukulele' | 'resim' | 'seramik'

type Ders = {
  id: string
  gun: number
  saat: number
  ogrenci: string
  brans: Brans
  durum: Durum
}

type Ogretmen = {
  id: string
  ad: string
  branslar: Brans[]
  izinGunu: number
  ucret: number
  dersler: Ders[]
}

const GUNLER = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar']
const KISA_GUNLER = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz']
const SAATLER = [14, 15, 16, 17, 18, 19]
const KAPALI_GUN = 6
const BUGUN = 3

const BRANS_ADI: Record<Brans, string> = {
  piyano: 'Piyano',
  solfej: 'Solfej',
  gitar: 'Gitar',
  ukulele: 'Ukulele',
  resim: 'Resim',
  seramik: 'Seramik',
}

/* Branş renkleri: uygulamadaki gibi tek renk; kutunun zemini bu renkten açılır, solda çubuk olur. */
const BRANS_RENGI: Record<Brans, string> = {
  piyano: 'oklch(0.66 0.11 238)',
  solfej: 'oklch(0.72 0.08 262)',
  gitar: 'oklch(0.74 0.12 72)',
  ukulele: 'oklch(0.78 0.10 92)',
  resim: 'oklch(0.66 0.10 158)',
  seramik: 'oklch(0.66 0.08 40)',
}

/* Uygulamadaki çizelgeyle aynı: kapalı/izinli günler hafif çizgili, ızgara çizgileri sönük. */
const CIZGILI = {
  backgroundImage:
    'repeating-linear-gradient(135deg, transparent 0 7px, color-mix(in oklab, var(--muted-foreground) 9%, transparent) 7px 8px)',
}
const CIZGI = 'border-border/45'

function d(id: string, gun: number, saat: number, ogrenci: string, brans: Brans, durum: Durum = 'planli'): Ders {
  return { id, gun, saat, ogrenci, brans, durum }
}

const OGRETMENLER: Ogretmen[] = [
  {
    id: 'selin',
    ad: 'Selin Arıkan',
    branslar: ['piyano', 'solfej'],
    izinGunu: 2,
    ucret: 800,
    dersler: [
      d('s1', 0, 14, 'Deniz Öztürk', 'piyano', 'geldi'),
      d('s2', 0, 16, 'İrem Güneş', 'solfej', 'geldi'),
      d('s3', 0, 17, 'Can Aydın', 'piyano', 'geldi'),
      d('s4', 1, 15, 'Elif Yıldız', 'piyano', 'geldi'),
      d('s5', 1, 17, 'Zeynep Kaya', 'piyano', 'gelmedi'),
      d('s6', 1, 18, 'Ada Yalçın', 'solfej', 'geldi'),
      d('s7', 3, 14, 'Kuzey Aslan', 'piyano'),
      d('s7b', 3, 15, 'Duru Eren', 'piyano'),
      d('s8', 3, 16, 'Defne Kurt', 'solfej'),
      d('s8b', 3, 17, 'Toprak Uçar', 'piyano'),
      d('s9', 4, 15, 'Mira Karaca', 'piyano'),
      d('s10', 4, 18, 'Emir Çetin', 'piyano'),
      d('s11', 5, 14, 'Lina Bozkurt', 'piyano'),
      d('s12', 5, 15, 'Aras Tunç', 'solfej'),
    ],
  },
  {
    id: 'murat',
    ad: 'Murat Demirtaş',
    branslar: ['gitar', 'ukulele'],
    izinGunu: 0,
    ucret: 700,
    dersler: [
      d('m1', 1, 16, 'Ali Şahin', 'gitar', 'geldi'),
      d('m2', 1, 18, 'Burak Arslan', 'gitar', 'geldi'),
      d('m3', 2, 15, 'Ece Çelik', 'gitar', 'gelmedi'),
      d('m4', 2, 17, 'Nil Ateş', 'ukulele', 'geldi'),
      d('m5', 3, 16, 'Kerem Polat', 'gitar'),
      d('m6', 3, 19, 'Umut Sezer', 'gitar'),
      d('m7', 4, 14, 'Ela Doğan', 'ukulele'),
      d('m8', 5, 16, 'Mert Koç', 'gitar'),
      d('m9', 5, 17, 'Oğuz Erdem', 'gitar'),
    ],
  },
  {
    id: 'deniz',
    ad: 'Deniz Uysal',
    branslar: ['resim', 'seramik'],
    izinGunu: 3,
    ucret: 650,
    dersler: [
      d('r1', 0, 15, 'Ömer Tekin', 'resim', 'geldi'),
      d('r2', 0, 17, 'Asya Kılıç', 'seramik', 'geldi'),
      d('r3', 2, 14, 'Nehir Aksoy', 'resim', 'geldi'),
      d('r4', 2, 16, 'Bora Yılmaz', 'resim', 'geldi'),
      d('r5', 4, 16, 'Duru Avcı', 'seramik'),
      d('r6', 4, 17, 'Toprak Er', 'resim'),
      d('r7', 5, 15, 'Lal Özkan', 'resim'),
      d('r8', 5, 18, 'Efe Kara', 'seramik'),
    ],
  },
]

const YENI_OGRENCILER = ['Yağmur Tan', 'Poyraz Ilgın', 'Beren Uçar', 'Çınar Gök', 'Masal Ören', 'Atlas Şen', 'Öykü Sarı', 'Rüzgar Ekin']

const SONRAKI_DURUM: Record<Durum, Durum> = { planli: 'geldi', geldi: 'gelmedi', gelmedi: 'planli' }

const tl = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 })

export function CizelgeDemo() {
  const [ogretmenId, setOgretmenId] = useState(OGRETMENLER[0].id)
  const [dersler, setDersler] = useState<Record<string, Ders[]>>(() =>
    Object.fromEntries(OGRETMENLER.map((o) => [o.id, o.dersler])),
  )
  const [eklenen, setEklenen] = useState(0)

  const ogretmen = OGRETMENLER.find((o) => o.id === ogretmenId) ?? OGRETMENLER[0]
  const liste = dersler[ogretmen.id]

  const geldi = liste.filter((x) => x.durum === 'geldi').length
  const gelmedi = liste.filter((x) => x.durum === 'gelmedi').length

  function yoklamaDegistir(id: string) {
    setDersler((onceki) => ({
      ...onceki,
      [ogretmen.id]: onceki[ogretmen.id].map((x) => (x.id === id ? { ...x, durum: SONRAKI_DURUM[x.durum] } : x)),
    }))
  }

  function dersEkle(gun: number, saat: number) {
    const ogrenci = YENI_OGRENCILER[eklenen % YENI_OGRENCILER.length]
    const brans = ogretmen.branslar[eklenen % ogretmen.branslar.length]
    setEklenen((n) => n + 1)
    setDersler((onceki) => ({
      ...onceki,
      [ogretmen.id]: [...onceki[ogretmen.id], d(`yeni-${ogretmen.id}-${gun}-${saat}`, gun, saat, ogrenci, brans)],
    }))
  }

  return (
    <div className="rounded-3xl bg-card p-3 shadow-xl sm:p-4">
      {/* Üst çubuk: uygulamadaki çizelge başlığı ve öğretmen seçimi */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1 pt-1 pb-3 sm:px-2">
        <div>
          <p className="text-sm font-semibold">Haftalık Çizelge</p>
          <p className="text-xs text-muted-foreground">Örnek kurs</p>
        </div>
        <div className="flex gap-1 rounded-xl p-1 neu-inset-sm" role="group" aria-label="Öğretmen">
          {OGRETMENLER.map((o) => (
            <button
              key={o.id}
              type="button"
              aria-pressed={o.id === ogretmen.id}
              onClick={() => setOgretmenId(o.id)}
              className={cn(
                'rounded-lg px-2.5 py-1 text-xs transition-[color,box-shadow] outline-none focus-visible:ring-2 focus-visible:ring-ring/50 sm:text-sm',
                o.id === ogretmen.id
                  ? 'bg-card font-medium text-primary-accent shadow-xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {o.ad}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl">
        <div className="grid min-w-[680px] grid-cols-[3.25rem_repeat(7,minmax(0,1fr))] text-sm">
          <div className={cn('border-b', CIZGI)} />
          {GUNLER.map((gun, i) => {
            const kapali = i === KAPALI_GUN || i === ogretmen.izinGunu
            const bugun = i === BUGUN
            return (
              <div key={gun} className={cn('border-b px-1 pt-1 pb-2', CIZGI)} style={kapali ? CIZGILI : undefined}>
                <div
                  className={cn(
                    'mx-auto flex max-w-32 flex-col items-center rounded-xl px-1.5 py-1 text-center text-xs font-medium',
                    bugun && 'text-primary-accent neu-inset-sm',
                    kapali && 'text-muted-foreground',
                  )}
                >
                  <span className="hidden lg:inline">{gun}</span>
                  <span className="lg:hidden">{KISA_GUNLER[i]}</span>
                  <span className="text-[11px] font-normal text-muted-foreground">
                    {bugun ? 'Bugün' : i === KAPALI_GUN ? 'Kurum kapalı' : i === ogretmen.izinGunu ? 'İzinli' : '\u00a0'}
                  </span>
                </div>
              </div>
            )
          })}

          {SAATLER.map((saat, satir) => (
            <div key={saat} className="contents">
              <div className={cn('h-16 border-b pt-1 pr-2.5 text-right text-xs font-medium tabular-nums text-muted-foreground', CIZGI)}>
                {saat}:00
              </div>
              {GUNLER.map((gun, sutun) => {
                const kapali = sutun === KAPALI_GUN || sutun === ogretmen.izinGunu
                const ders = liste.find((x) => x.gun === sutun && x.saat === saat)
                return (
                  <div
                    key={`${gun}-${saat}`}
                    className={cn(
                      'group/hucre relative h-16 border-b border-l p-1',
                      CIZGI,
                      sutun === BUGUN && 'bg-primary/[0.025]',
                    )}
                    style={kapali ? CIZGILI : undefined}
                  >
                    {ders ? (
                      <DersKutusu
                        key={`${ogretmen.id}-${ders.id}`}
                        ders={ders}
                        gun={gun}
                        saat={saat}
                        gecikme={(sutun * 6 + satir) * 22}
                        onClick={() => yoklamaDegistir(ders.id)}
                      />
                    ) : kapali ? null : (
                      <button
                        type="button"
                        onClick={() => dersEkle(sutun, saat)}
                        aria-label={`${gun} ${saat}:00 saatine ders ekle`}
                        className="flex size-full items-center justify-center rounded-lg text-xs text-primary-accent opacity-0 transition-[opacity,box-shadow] outline-none group-hover/hucre:opacity-100 group-hover/hucre:neu-inset-sm focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring/50 [@media(hover:none)]:opacity-40"
                      >
                        <Plus className="mr-0.5 size-3.5" />
                        Ekle
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Canlı özet: yoklamaya göre hesaba yazılan tutar */}
      <dl aria-live="polite" className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <Ozet etiket="Bu hafta" deger={`${liste.length} ders`} />
        <Ozet etiket="Yoklaması alınan" deger={`${geldi + gelmedi} ders`} />
        <Ozet etiket="Gelmeyen" deger={`${gelmedi} öğrenci`} />
        {/* Varsayılan kural: haber vermeden gelmeyenin dersi de hesaba yazılır (kurum kapatabilir). */}
        <Ozet etiket="Veli hesaplarına yazılan" deger={tl.format((geldi + gelmedi) * ogretmen.ucret)} vurgu />
      </dl>
    </div>
  )
}

function DersKutusu({
  ders,
  gun,
  saat,
  gecikme,
  onClick,
}: {
  ders: Ders
  gun: string
  saat: number
  gecikme: number
  onClick: () => void
}) {
  const gelmedi = ders.durum === 'gelmedi'
  const geldi = ders.durum === 'geldi'
  const renk = BRANS_RENGI[ders.brans]
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${ders.ogrenci}, ${BRANS_ADI[ders.brans]}, ${gun} ${saat}:00. Yoklama: ${
        geldi ? 'geldi' : gelmedi ? 'gelmedi' : 'alınmadı'
      }. Değiştirmek için dokunun.`}
      style={
        {
          '--renk': renk,
          animationDelay: `${gecikme}ms`,
          backgroundColor: gelmedi ? 'transparent' : `color-mix(in oklab, ${renk} ${geldi ? 8 : 15}%, var(--card))`,
        } as React.CSSProperties
      }
      className={cn(
        'relative flex size-full flex-col justify-center gap-0.5 overflow-hidden rounded-lg py-1 pr-1.5 pl-3 text-left outline-none',
        'transition-[translate,box-shadow] duration-150 focus-visible:ring-2 focus-visible:ring-ring/50',
        'animate-in fade-in-0 zoom-in-95 fill-mode-backwards duration-500 motion-reduce:animate-none',
        gelmedi
          ? 'outline-1 -outline-offset-1 outline-dashed outline-muted-foreground/40 hover:bg-card/40'
          : cn(geldi ? 'shadow-2xs' : 'shadow-xs', 'hover:-translate-y-px hover:shadow-sm active:translate-y-0 active:neu-inset-sm'),
      )}
    >
      {/* Branş rengi: solda yuvarlak çubuk */}
      <span aria-hidden className="absolute inset-y-1.5 left-1 w-[3px] rounded-full bg-(--renk)" />
      <span className="flex min-w-0 items-center gap-1">
        <span
          className={cn(
            'truncate text-xs font-medium leading-tight',
            gelmedi ? 'text-muted-foreground' : geldi ? 'text-foreground/80' : 'text-foreground',
          )}
        >
          <span className="sm:hidden">{ders.ogrenci.split(' ')[0]}</span>
          <span className="hidden sm:inline">{ders.ogrenci}</span>
        </span>
        <YoklamaIsareti durum={ders.durum} />
      </span>
      {gelmedi ? (
        <span className="w-fit truncate rounded-full bg-destructive/10 px-1.5 py-px text-[10px] font-medium leading-tight text-destructive">
          Gelmedi
        </span>
      ) : (
        <span className="truncate text-[11px] leading-tight text-muted-foreground">{BRANS_ADI[ders.brans]}</span>
      )}
    </button>
  )
}

function YoklamaIsareti({ durum }: { durum: Durum }) {
  if (durum === 'geldi') {
    return <Check aria-hidden className="ml-auto size-3.5 shrink-0 text-emerald-600" strokeWidth={2.5} />
  }
  if (durum === 'gelmedi') {
    return <X aria-hidden className="ml-auto size-3.5 shrink-0 text-destructive" strokeWidth={2.5} />
  }
  return <span aria-hidden className="ml-auto size-3.5 shrink-0 rounded-full neu-inset-sm" />
}

function Ozet({ etiket, deger, vurgu }: { etiket: string; deger: string; vurgu?: boolean }) {
  return (
    <div className="rounded-xl px-3 py-2 neu-inset-sm">
      <dt className="text-xs text-muted-foreground">{etiket}</dt>
      <dd className={cn('font-semibold tabular-nums', vurgu && 'text-primary-accent')}>{deger}</dd>
    </div>
  )
}
