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

/* Branş renkleri: uygulamadaki branş paleti gibi yumuşak zemin + koyu şerit. */
const BRANS_RENGI: Record<Brans, string> = {
  piyano: 'bg-[oklch(0.93_0.045_234)] border-l-[oklch(0.62_0.11_238)]',
  solfej: 'bg-[oklch(0.955_0.025_240)] border-l-[oklch(0.72_0.08_240)]',
  gitar: 'bg-[oklch(0.94_0.045_78)] border-l-[oklch(0.70_0.10_70)]',
  ukulele: 'bg-[oklch(0.96_0.03_82)] border-l-[oklch(0.78_0.08_78)]',
  resim: 'bg-[oklch(0.94_0.04_160)] border-l-[oklch(0.62_0.08_160)]',
  seramik: 'bg-[oklch(0.955_0.025_150)] border-l-[oklch(0.72_0.06_150)]',
}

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
      d('s8', 3, 16, 'Defne Kurt', 'solfej'),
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
    <div className="overflow-hidden rounded-2xl border bg-card shadow-2xl ring-1 ring-black/[0.03]">
      {/* Üst çubuk: uygulamadaki çizelge başlığı ve öğretmen seçimi */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-sidebar/60 px-4 py-3 sm:px-5">
        <div>
          <p className="text-sm font-semibold">Haftalık Çizelge</p>
          <p className="text-xs text-muted-foreground">Modern Sanat Akademisi</p>
        </div>
        <div className="flex rounded-lg border bg-background p-0.5" role="group" aria-label="Öğretmen">
          {OGRETMENLER.map((o) => (
            <button
              key={o.id}
              type="button"
              aria-pressed={o.id === ogretmen.id}
              onClick={() => setOgretmenId(o.id)}
              className={cn(
                'rounded-md px-2.5 py-1 text-xs transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm',
                o.id === ogretmen.id ? 'bg-primary font-medium text-primary-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {o.ad}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto">
        <div className="grid min-w-[680px] grid-cols-[3.25rem_repeat(7,minmax(0,1fr))] text-sm">
          <div className="border-b" />
          {GUNLER.map((gun, i) => (
            <div
              key={gun}
              className={cn(
                'border-b border-l px-2 py-2 text-xs font-medium',
                (i === KAPALI_GUN || i === ogretmen.izinGunu) && 'bg-muted/70 text-muted-foreground',
                i === BUGUN && 'text-primary-accent',
              )}
            >
              <span className="hidden lg:inline">{gun}</span>
              <span className="lg:hidden">{KISA_GUNLER[i]}</span>
              {i === BUGUN && <span className="block font-normal">Bugün</span>}
              {i === KAPALI_GUN && <span className="block font-normal">Kurum kapalı</span>}
              {i === ogretmen.izinGunu && i !== KAPALI_GUN && <span className="block font-normal">İzinli</span>}
            </div>
          ))}

          {SAATLER.map((saat, satir) => (
            <div key={saat} className="contents">
              <div className="h-[3.75rem] border-b px-2 py-1.5 text-right text-xs font-medium tabular-nums text-muted-foreground">
                {saat}:00
              </div>
              {GUNLER.map((gun, sutun) => {
                const kapali = sutun === KAPALI_GUN || sutun === ogretmen.izinGunu
                const ders = liste.find((x) => x.gun === sutun && x.saat === saat)
                return (
                  <div
                    key={`${gun}-${saat}`}
                    className={cn('group/hucre relative h-[3.75rem] border-b border-l p-1', kapali && 'bg-muted/70')}
                  >
                    {ders ? (
                      <button
                        key={`${ogretmen.id}-${ders.id}`}
                        type="button"
                        onClick={() => yoklamaDegistir(ders.id)}
                        aria-label={`${ders.ogrenci}, ${BRANS_ADI[ders.brans]}, ${gun} ${saat}:00. Yoklama: ${
                          ders.durum === 'geldi' ? 'geldi' : ders.durum === 'gelmedi' ? 'gelmedi' : 'alınmadı'
                        }. Değiştirmek için dokunun.`}
                        style={{ animationDelay: `${(sutun * 6 + satir) * 22}ms` }}
                        className={cn(
                          'flex size-full flex-col justify-between rounded-md border-l-[3px] px-1.5 py-1 text-left shadow-xs transition-[transform,box-shadow] outline-none',
                          'animate-in fade-in-0 zoom-in-95 fill-mode-backwards duration-500 motion-reduce:animate-none',
                          'hover:-translate-y-px hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring active:translate-y-0',
                          BRANS_RENGI[ders.brans],
                          ders.durum === 'gelmedi' && 'opacity-70',
                        )}
                      >
                        <span className="flex items-start justify-between gap-1">
                          <span className="truncate text-xs font-semibold leading-tight text-foreground">
                            <span className="sm:hidden">{ders.ogrenci.split(' ')[0]}</span>
                            <span className="hidden sm:inline">{ders.ogrenci}</span>
                          </span>
                          <YoklamaIsareti durum={ders.durum} />
                        </span>
                        <span className="truncate text-[11px] leading-tight text-muted-foreground">
                          {ders.durum === 'gelmedi' ? 'Telafi bekliyor' : BRANS_ADI[ders.brans]}
                        </span>
                      </button>
                    ) : kapali ? null : (
                      <button
                        type="button"
                        onClick={() => dersEkle(sutun, saat)}
                        aria-label={`${gun} ${saat}:00 saatine ders ekle`}
                        className="flex size-full items-center justify-center rounded-md text-xs text-muted-foreground opacity-0 transition-opacity outline-none group-hover/hucre:bg-accent/60 group-hover/hucre:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring [@media(hover:none)]:opacity-40"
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
      <dl
        aria-live="polite"
        className="grid grid-cols-2 gap-x-4 gap-y-3 border-t bg-sidebar/60 px-4 py-3 text-sm sm:grid-cols-4 sm:px-5"
      >
        <Ozet etiket="Bu hafta" deger={`${liste.length} ders`} />
        <Ozet etiket="Yoklaması alınan" deger={`${geldi + gelmedi} ders`} />
        <Ozet etiket="Telafi bekleyen" deger={`${gelmedi} öğrenci`} />
        <Ozet etiket="Veli hesaplarına yazılan" deger={tl.format(geldi * ogretmen.ucret)} vurgu />
      </dl>
    </div>
  )
}

function YoklamaIsareti({ durum }: { durum: Durum }) {
  if (durum === 'geldi') {
    return (
      <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-primary-accent text-white">
        <Check className="size-2.5" strokeWidth={3} />
      </span>
    )
  }
  if (durum === 'gelmedi') {
    return (
      <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-destructive text-white">
        <X className="size-2.5" strokeWidth={3} />
      </span>
    )
  }
  return <span className="size-4 shrink-0 rounded-full border border-foreground/20 bg-background/70" />
}

function Ozet({ etiket, deger, vurgu }: { etiket: string; deger: string; vurgu?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{etiket}</dt>
      <dd className={cn('font-semibold tabular-nums', vurgu && 'text-primary-accent')}>{deger}</dd>
    </div>
  )
}
