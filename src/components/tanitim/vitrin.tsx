'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  HandCoins,
  MessageCircle,
  UserRound,
  Wallet,
  type LucideIcon,
} from 'lucide-react'

import { CizelgeDemo } from '@/components/tanitim/cizelge-demo'
import { cn } from '@/lib/utils'

/*
 * Ana sayfadaki özellik vitrini: uygulamanın ekranlarından sadeleştirilmiş,
 * veritabanına bağlı olmayan örnekler. Sekmeler ve oklar yatay kaydırmalı
 * bir şeridi (scroll-snap) sürer; telefonda parmakla da kaydırılır.
 */

type Slayt = { kod: string; ad: string; ikon: LucideIcon; baslik: string; aciklama: string; icerik: ReactNode }

const tl = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 })

export function Vitrin() {
  const serit = useRef<HTMLDivElement>(null)
  const [aktif, setAktif] = useState(0)
  const [yukseklik, setYukseklik] = useState<number | null>(null)

  const slaytlar: Slayt[] = [
    {
      kod: 'cizelge',
      ad: 'Çizelge',
      ikon: CalendarDays,
      baslik: 'Haftalık çizelge',
      aciklama: 'Boş bir saate dokunup ders ekleyin, bir derse dokunup yoklamayı işaretleyin. Uygulamada dersi sürükleyip kalıcı olarak yeni saatine taşırsınız.',
      icerik: <CizelgeDemo />,
    },
    {
      kod: 'yoklama',
      ad: 'Yoklama',
      ikon: ClipboardCheck,
      baslik: 'Öğretmenin telefonundan yoklama',
      aciklama: 'Öğretmen yalnız kendi derslerini görür; yoklamayı aldığı an ders veli hesabına yazılır.',
      icerik: <YoklamaSlayti />,
    },
    {
      kod: 'tahsilat',
      ad: 'Tahsilat',
      ikon: Wallet,
      baslik: 'Kim ne kadar ödedi, bir bakışta',
      aciklama: 'Borçlu, peşin ödemiş ve hesabı kapalı öğrenciler ayrı ayrı; ödenmemiş dersler tek bakışta.',
      icerik: <TahsilatSlayti />,
    },
    {
      kod: 'ogrenci',
      ad: 'Öğrenci kartı',
      ikon: UserRound,
      baslik: 'Öğrencinin bütün hikâyesi tek kartta',
      aciklama: 'Veli bilgisi, paketteki kalan hak, seviye ve repertuvar; kursunuza özgü bilgiler için kendi alanlarınız.',
      icerik: <OgrenciSlayti />,
    },
    {
      kod: 'hakedis',
      ad: 'Hak ediş',
      ikon: HandCoins,
      baslik: 'Ay sonunda öğretmen ödemeleri hazır',
      aciklama: 'Ders başı ücret ya da aylık maaş: her öğretmen kendi ücretiyle, yoklaması alınan derslerden hesaplanır.',
      icerik: <HakedisSlayti />,
    },
    {
      kod: 'mesaj',
      ad: 'Veli mesajı',
      ikon: MessageCircle,
      baslik: 'Veliye hazır WhatsApp mesajı',
      aciklama: 'Şablonu seçin, DersYap öğrencinin bilgileriyle doldursun; mesaj sizin telefonunuzdan gider.',
      icerik: <MesajSlayti />,
    },
  ]

  const git = useCallback((i: number) => {
    const el = serit.current
    if (!el) return
    const hedef = Math.max(0, Math.min(i, el.children.length - 1))
    const azHareket = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollTo({ left: hedef * el.clientWidth, behavior: azHareket ? 'auto' : 'smooth' })
  }, [])

  // Şerit kaydıkça (ok, sekme ya da parmakla) etkin sekmeyi güncelle.
  useEffect(() => {
    const el = serit.current
    if (!el) return
    let kare = 0
    const izle = () => {
      cancelAnimationFrame(kare)
      kare = requestAnimationFrame(() => setAktif(Math.round(el.scrollLeft / Math.max(el.clientWidth, 1))))
    }
    el.addEventListener('scroll', izle, { passive: true })
    return () => {
      el.removeEventListener('scroll', izle)
      cancelAnimationFrame(kare)
    }
  }, [])

  // Şeridin yüksekliği etkin ekranınkine uyar (kısa ekranın altında boşluk kalmasın).
  useEffect(() => {
    const panel = serit.current?.children[aktif] as HTMLElement | undefined
    if (!panel) return
    const olc = () => setYukseklik(panel.offsetHeight)
    olc()
    const gozlem = new ResizeObserver(olc)
    gozlem.observe(panel)
    return () => gozlem.disconnect()
  }, [aktif])

  const s = slaytlar[aktif] ?? slaytlar[0]

  return (
    <div>
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-6">
      <p className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-medium text-primary-accent">
        Uygulamanın içinden
        <span className="rounded-full px-2.5 py-0.5 text-xs font-normal text-muted-foreground neu-inset-sm">
          Örnek ekranlar · isimler ve tutarlar temsilî
        </span>
      </p>
      {/* Sekmeler */}
      <div className="flex items-center gap-3">
        <div
          role="tablist"
          aria-label="Uygulamanın ekranları"
          className="-mx-1 flex flex-1 gap-1 overflow-x-auto rounded-2xl p-1 neu-inset-sm [scrollbar-width:none]"
        >
          {slaytlar.map((x, i) => (
            <button
              key={x.kod}
              type="button"
              role="tab"
              id={`vitrin-sekme-${x.kod}`}
              aria-selected={i === aktif}
              aria-controls={`vitrin-${x.kod}`}
              onClick={() => git(i)}
              className={cn(
                'flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-sm whitespace-nowrap transition-[color,box-shadow] outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
                i === aktif ? 'bg-card font-medium text-primary-accent shadow-xs' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <x.ikon className="size-4" aria-hidden />
              {x.ad}
            </button>
          ))}
        </div>
        <div className="hidden gap-2 sm:flex">
          <OkDugmesi yon="geri" disabled={aktif === 0} onClick={() => git(aktif - 1)} />
          <OkDugmesi yon="ileri" disabled={aktif === slaytlar.length - 1} onClick={() => git(aktif + 1)} />
        </div>
      </div>

      {/* Etkin ekranın açıklaması */}
      <div aria-live="polite" className="mt-5 mb-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h3 className="font-display text-lg font-semibold tracking-tight">{s.baslik}</h3>
        <p className="text-sm text-muted-foreground">{s.aciklama}</p>
      </div>
      </div>

      {/* Kayan şerit */}
      <div
        ref={serit}
        style={yukseklik ? { height: yukseklik } : undefined}
        className="-my-14 flex snap-x snap-mandatory items-start overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:none] motion-safe:transition-[height] motion-safe:duration-300 [&::-webkit-scrollbar]:hidden"
      >
        {slaytlar.map((x, i) => (
          <section
            key={x.kod}
            id={`vitrin-${x.kod}`}
            role="tabpanel"
            aria-labelledby={`vitrin-sekme-${x.kod}`}
            aria-hidden={i !== aktif}
            inert={i !== aktif}
            className="w-full shrink-0 snap-center py-14"
          >
            <div className="mx-auto w-full max-w-6xl px-5 sm:px-6">{x.icerik}</div>
          </section>
        ))}
      </div>

      {/* Telefon için nokta göstergesi */}
      <div className="mt-2 flex justify-center gap-1.5 sm:hidden" aria-hidden>
        {slaytlar.map((x, i) => (
          <span key={x.kod} className={cn('h-1.5 rounded-full transition-all', i === aktif ? 'w-5 bg-primary-accent' : 'w-1.5 bg-muted-foreground/30')} />
        ))}
      </div>
    </div>
  )
}

function OkDugmesi({ yon, disabled, onClick }: { yon: 'geri' | 'ileri'; disabled: boolean; onClick: () => void }) {
  const Ikon = yon === 'geri' ? ChevronLeft : ChevronRight
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={yon === 'geri' ? 'Önceki ekran' : 'Sonraki ekran'}
      className="flex size-11 items-center justify-center rounded-xl bg-card shadow-sm transition-[box-shadow,opacity,color] outline-none hover:text-primary-accent active:neu-inset-sm focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-40 disabled:shadow-xs"
    >
      <Ikon className="size-5" aria-hidden />
    </button>
  )
}

/** Vitrin ekranlarının ortak kabı: çizelge demosuyla aynı kart. */
function Pano({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('rounded-3xl bg-card p-4 shadow-xl sm:p-6', className)}>{children}</div>
}

function Rozet({ ton, children }: { ton: 'borc' | 'pesin' | 'kapali' | 'yesil'; children: ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        ton === 'borc' && 'bg-destructive/10 text-destructive',
        ton === 'pesin' && 'bg-primary/20 text-primary-accent',
        ton === 'kapali' && 'bg-muted text-muted-foreground',
        ton === 'yesil' && 'bg-emerald-600/10 text-emerald-700 dark:text-emerald-300',
      )}
    >
      {children}
    </span>
  )
}

function Kutucuk({ etiket, deger, vurgu }: { etiket: string; deger: string; vurgu?: 'kirmizi' | 'mavi' }) {
  return (
    <div className="rounded-xl px-3.5 py-2.5 neu-inset-sm">
      <p className="text-xs text-muted-foreground">{etiket}</p>
      <p
        className={cn(
          'mt-0.5 text-lg font-semibold tabular-nums',
          vurgu === 'kirmizi' && 'text-destructive',
          vurgu === 'mavi' && 'text-primary-accent',
        )}
      >
        {deger}
      </p>
    </div>
  )
}

/* ---------------------------------------------------------------- Yoklama */

type Yoklama = 'geldi' | 'gelmedi' | 'izinli' | null

const BUGUNUN_DERSLERI = [
  { saat: '14:00', ad: 'Kuzey Aslan', ders: 'Piyano' },
  { saat: '15:00', ad: 'Mira Karaca', ders: 'Piyano' },
  { saat: '16:00', ad: 'Defne Kurt', ders: 'Solfej' },
  { saat: '17:00', ad: 'Emir Çetin', ders: 'Piyano' },
]

function YoklamaSlayti() {
  const [durum, setDurum] = useState<Yoklama[]>(['geldi', 'geldi', null, null])
  const isaretle = (i: number, d: Yoklama) => setDurum((o) => o.map((x, j) => (j === i ? (x === d ? null : d) : x)))
  // Kurum kuralı (uygulamada varsayılan açık): haber vermeden gelmeyenin dersi de hesaba yazılır.
  const [gelmeyeniYaz, setGelmeyeniYaz] = useState(true)
  const yazilirMi = (d: Yoklama) => d === 'geldi' || (d === 'gelmedi' && gelmeyeniYaz)
  const yazilan = durum.filter(yazilirMi).length

  return (
    <Pano className="grid items-center gap-8 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:p-10">
      {/* Telefon */}
      <div className="mx-auto w-full max-w-[320px] rounded-[2.5rem] bg-card p-2.5 shadow-xl">
        <div className="rounded-[2rem] px-4 pt-5 pb-5 neu-inset-sm">
          <div className="mx-auto mb-4 h-1.5 w-16 rounded-full bg-muted-foreground/20" aria-hidden />
          <p className="text-xs text-muted-foreground">Bugün · Perşembe</p>
          <p className="font-semibold">Selin Arıkan</p>
          <ul className="mt-4 flex flex-col gap-2.5">
            {BUGUNUN_DERSLERI.map((d, i) => (
              <li key={d.ad} className="rounded-xl bg-card p-2.5 shadow-xs">
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="font-medium">{d.ad}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {d.saat} · {d.ders}
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-3 gap-1" role="group" aria-label={`${d.ad} yoklaması`}>
                  {(
                    [
                      ['geldi', 'Geldi'],
                      ['gelmedi', 'Gelmedi'],
                      ['izinli', 'İzinli'],
                    ] as const
                  ).map(([kod, ad]) => (
                    <button
                      key={kod}
                      type="button"
                      aria-pressed={durum[i] === kod}
                      onClick={() => isaretle(i, kod)}
                      className={cn(
                        'h-8 rounded-lg text-xs font-medium transition-[background-color,color,box-shadow] outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
                        durum[i] === kod
                          ? kod === 'geldi'
                            ? 'bg-emerald-600 text-white shadow-2xs'
                            : kod === 'gelmedi'
                              ? 'bg-destructive text-white shadow-2xs'
                              : 'bg-amber-500 text-amber-950 shadow-2xs'
                          : 'text-muted-foreground neu-inset-sm hover:text-foreground',
                      )}
                    >
                      {ad}
                    </button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Sonuç */}
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          <Kutucuk etiket="Yoklaması alınan" deger={`${durum.filter(Boolean).length} / ${BUGUNUN_DERSLERI.length}`} />
          <Kutucuk etiket="Veli hesaplarına yazılan" deger={tl.format(yazilan * 800)} vurgu="mavi" />
        </div>
        <div className="rounded-2xl bg-card p-4 shadow-sm">
          <p className="text-sm font-semibold">Bugünün hesabı</p>
          <ul className="mt-2 flex flex-col gap-2 text-sm">
            {BUGUNUN_DERSLERI.map((d, i) => (
              <li key={d.ad} className="flex items-center justify-between gap-3">
                <span>
                  {d.ad} <span className="text-muted-foreground">· {d.ders}</span>
                </span>
                {durum[i] === null ? (
                  <span className="text-xs text-muted-foreground">Yoklama bekliyor</span>
                ) : yazilirMi(durum[i]) ? (
                  <Rozet ton="pesin">₺800 hesaba yazıldı</Rozet>
                ) : (
                  <Rozet ton="kapali">Hesaba yazılmadı</Rozet>
                )}
              </li>
            ))}
          </ul>
        </div>
        <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl p-4 text-sm neu-inset-sm">
          <span>
            <span className="block font-medium">Haber vermeden gelmeyenin dersi hesaba yazılsın</span>
            <span className="block text-xs text-muted-foreground">Kurum kuralı; ayarlardan değişir</span>
          </span>
          <input
            type="checkbox"
            checked={gelmeyeniYaz}
            onChange={(e) => setGelmeyeniYaz(e.target.checked)}
            className="size-5 shrink-0 accent-primary-accent"
          />
        </label>
        <p className="text-sm leading-relaxed text-muted-foreground">
          İzinli işaretlenen ders hesaba yazılmaz. Önceden iptal edilen ders, kurallarınıza göre telafi listesine düşer.
        </p>
      </div>
    </Pano>
  )
}

/* --------------------------------------------------------------- Tahsilat */

const HESAPLAR = [
  { ad: 'Elif Yıldız', ders: 'Piyano', yapilan: 4, odenen: 8, durum: '4 ders peşin', ton: 'pesin' },
  { ad: 'Nehir Aksoy', ders: 'Şan', yapilan: 4, odenen: 10, durum: '6 ders peşin', ton: 'pesin' },
  { ad: 'Can Aydın', ders: 'Piyano', yapilan: 4, odenen: 4, durum: 'Hesap kapalı', ton: 'kapali' },
  { ad: 'Kerem Polat', ders: 'Bateri', yapilan: 3, odenen: 1, durum: '1.500 TL borç', ton: 'borc' },
  { ad: 'Ali Şahin', ders: 'Gitar', yapilan: 4, odenen: 2, durum: '1.400 TL borç', ton: 'borc' },
] as const

function TahsilatSlayti() {
  return (
    <Pano className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kutucuk etiket="Aralık tahsilatı" deger="₺18.400" />
        <Kutucuk etiket="Ödenmemiş dersler" deger="₺2.900" vurgu="kirmizi" />
        <Kutucuk etiket="Peşin bakiye" deger="₺8.000" vurgu="mavi" />
        <Kutucuk etiket="Ödeme bekleyen veli" deger="2" />
      </div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)]">
        <div className="overflow-hidden rounded-2xl neu-inset-sm">
          <table className="w-full text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr>
                <th className="px-4 pt-3 pb-2 text-left font-medium">Öğrenci</th>
                <th className="hidden px-4 pt-3 pb-2 text-right font-medium sm:table-cell">Yapılan</th>
                <th className="hidden px-4 pt-3 pb-2 text-right font-medium sm:table-cell">Ödenen</th>
                <th className="px-4 pt-3 pb-2 text-right font-medium">Durum</th>
              </tr>
            </thead>
            <tbody>
              {HESAPLAR.map((h) => (
                <tr key={h.ad} className="border-t border-border/50">
                  <td className="px-4 py-2.5">
                    <span className="block font-medium">{h.ad}</span>
                    <span className="block text-xs text-muted-foreground">{h.ders}</span>
                  </td>
                  <td className="hidden px-4 py-2.5 text-right tabular-nums sm:table-cell">{h.yapilan} ders</td>
                  <td className="hidden px-4 py-2.5 text-right tabular-nums sm:table-cell">{h.odenen} ders</td>
                  <td className="px-4 py-2.5 text-right">
                    <Rozet ton={h.ton}>{h.durum}</Rozet>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col gap-3">
          <p className="text-sm font-semibold">Son ödemeler</p>
          {[
            ['Nehir Aksoy', '10 ders · nakit', '₺8.000'],
            ['Elif Yıldız', '8 ders · havale', '₺6.400'],
            ['Can Aydın', '4 ders · kart', '₺3.200'],
          ].map(([ad, alt, tutar]) => (
            <div key={ad} className="flex items-center justify-between gap-3 rounded-xl bg-card px-3.5 py-2.5 shadow-xs">
              <span className="flex flex-col">
                <span className="text-sm font-medium">{ad}</span>
                <span className="text-xs text-muted-foreground">{alt}</span>
              </span>
              <span className="text-sm font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">{tutar}</span>
            </div>
          ))}
        </div>
      </div>
    </Pano>
  )
}

/* ---------------------------------------------------------- Öğrenci kartı */

function OgrenciSlayti() {
  return (
    <Pano className="grid gap-5 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)]">
      <div className="flex flex-col gap-4 rounded-2xl p-5 neu-inset-sm">
        <div className="flex items-center gap-3">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-card text-lg font-semibold text-primary-accent shadow-sm">
            MK
          </span>
          <div>
            <p className="text-lg font-semibold">Mira Karaca</p>
            <p className="text-sm text-muted-foreground">Piyano · Selin Arıkan</p>
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm">
          <dt className="text-muted-foreground">Veli</dt>
          <dd className="text-right">Ayşe Karaca</dd>
          <dt className="text-muted-foreground">Ders günü</dt>
          <dd className="text-right">Cuma 15:00</dd>
          <dt className="text-muted-foreground">Seviye</dt>
          <dd className="text-right">Grade 2</dd>
          <dt className="text-muted-foreground">Kayıt</dt>
          <dd className="text-right">Eylül 2025</dd>
        </dl>
        <div className="rounded-xl bg-card p-3.5 shadow-xs">
          <p className="text-xs text-muted-foreground">8 derslik piyano paketi</p>
          <div className="mt-2 flex gap-1.5" aria-hidden>
            {Array.from({ length: 8 }, (_, i) => (
              <span key={i} className={cn('size-3.5 rounded-full', i < 5 ? 'bg-primary-accent' : 'neu-inset-sm')} />
            ))}
          </div>
          <p className="mt-2 text-sm font-medium">3 ders kaldı</p>
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="rounded-2xl bg-card p-5 shadow-sm">
          <p className="text-sm font-semibold">Repertuvar</p>
          <ul className="mt-3 flex flex-col gap-2.5 text-sm">
            {(
              [
                ['Clementi, Sonatin Op. 36 No. 1', 'Sahnede çalındı', 'yesil'],
                ['Beethoven, Für Elise', 'Çalışılıyor', 'pesin'],
                ['Bach, Minuet in G', 'Tamamlandı', 'yesil'],
                ['Burgmüller, Arabesque', 'Verildi', 'kapali'],
              ] as const
            ).map(([eser, durum, ton]) => (
              <li key={eser} className="flex items-center justify-between gap-3">
                <span className="truncate">{eser}</span>
                <Rozet ton={ton}>{durum}</Rozet>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-2xl bg-card p-5 shadow-sm">
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-sm font-semibold">Özel alanlar</p>
            <span className="text-xs text-muted-foreground">kurumun tanımladığı</span>
          </div>
          <dl className="mt-3 flex flex-col gap-2.5 text-sm">
            {[
              ['Evdeki enstrümanı', 'Dijital piyano'],
              ['Okulu', 'Atatürk Ortaokulu'],
              ['Hedefi', 'Grade 3 sınavı'],
              ['Fotoğraf izni', 'Var'],
            ].map(([alan, deger]) => (
              <div key={alan} className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">{alan}</dt>
                <dd className="text-right font-medium">{deger}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="rounded-2xl p-4 text-sm leading-relaxed neu-inset-sm sm:col-span-2">
          <span className="font-medium">Öğretmen notu:</span>{' '}
          <span className="text-muted-foreground">
            Sol el bağımsızlığı iyi gidiyor. Sınav hazırlığı için gam ve arpejlere haftada iki kez ağırlık verelim.
          </span>
        </div>
      </div>
    </Pano>
  )
}

/* --------------------------------------------------------------- Hak ediş */

const OGRETMEN_HAKEDIS = [
  { ad: 'Selin Arıkan', brans: 'Piyano, solfej', tur: 'Ders başı ₺400', ayrinti: '18 ders', tutar: 7200 },
  { ad: 'Murat Demirtaş', brans: 'Gitar, ukulele', tur: 'Ders başı ₺450', ayrinti: '14 ders', tutar: 6300 },
  { ad: 'Deniz Uysal', brans: 'Resim, seramik', tur: 'Aylık maaş', ayrinti: '22 ders', tutar: 12000 },
]

function HakedisSlayti() {
  const enYuksek = Math.max(...OGRETMEN_HAKEDIS.map((o) => o.tutar))
  const toplam = OGRETMEN_HAKEDIS.reduce((t, o) => t + o.tutar, 0)
  return (
    <Pano className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold">Aralık hak edişleri</p>
          <p className="text-xs text-muted-foreground">Yoklaması alınan derslerden hesaplandı</p>
        </div>
        <div className="text-right">
          <p className="text-xs text-muted-foreground">Toplam</p>
          <p className="font-display text-2xl font-semibold tabular-nums text-primary-accent">{tl.format(toplam)}</p>
        </div>
      </div>
      <ul className="flex flex-col gap-3">
        {OGRETMEN_HAKEDIS.map((o) => (
          <li key={o.ad} className="grid items-center gap-3 rounded-2xl bg-card p-4 shadow-sm sm:grid-cols-[minmax(0,3fr)_minmax(0,4fr)_auto] sm:gap-6">
            <div className="flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl text-sm font-semibold text-primary-accent neu-inset-sm">
                {o.ad
                  .split(' ')
                  .map((p) => p[0])
                  .join('')}
              </span>
              <span className="flex flex-col">
                <span className="font-medium">{o.ad}</span>
                <span className="text-xs text-muted-foreground">{o.brans}</span>
              </span>
            </div>
            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>{o.tur}</span>
                <span className="tabular-nums">{o.ayrinti}</span>
              </div>
              <div className="h-2.5 rounded-full neu-inset-sm" aria-hidden>
                <div className="h-full rounded-full bg-primary" style={{ width: `${(o.tutar / enYuksek) * 100}%` }} />
              </div>
            </div>
            <p className="text-right text-lg font-semibold tabular-nums">{tl.format(o.tutar)}</p>
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted-foreground">
        Her hak edişin ders ders dökümü görünür. Branşa ya da ders süresine göre farklı ücret tanımlayabilir, haber vermeden gelinmeyen derslerin ödenip ödenmeyeceğini seçebilirsiniz.
      </p>
    </Pano>
  )
}

/* ------------------------------------------------------------ Veli mesajı */

const SABLONLAR = [
  {
    kod: 'hatirlatma',
    ad: 'Ders hatırlatma',
    metin: 'Merhaba Ayşe Hanım, Mira’nın yarın (Cuma) saat 15:00’te piyano dersi var. Görüşmek üzere!',
  },
  {
    kod: 'paket',
    ad: 'Paket hakkı azaldı',
    metin:
      'Merhaba Ayşe Hanım, Mira’nın 8 derslik piyano paketinde 1 ders hakkı kaldı. Yenilemek isterseniz bize yazmanız yeterli.',
  },
  {
    kod: 'telafi',
    ad: 'Telafi dersi',
    metin:
      'Merhaba Ayşe Hanım, Mira’nın iptal olan piyano dersi için Salı 16:00’ya telafi dersi planladık. Uygun değilse bize yazın.',
  },
  {
    kod: 'iptal',
    ad: 'Ders iptali',
    metin:
      'Merhaba Ayşe Hanım, öğretmenimiz Selin Hanım’ın rahatsızlığı nedeniyle Mira’nın Cuma 15:00 dersi iptal edildi. Telafi için sizinle iletişime geçeceğiz.',
  },
]

function MesajSlayti() {
  const [secili, setSecili] = useState(SABLONLAR[0].kod)
  const sablon = SABLONLAR.find((x) => x.kod === secili) ?? SABLONLAR[0]
  return (
    <Pano className="grid items-center gap-8 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:p-10">
      <div className="flex flex-col gap-4">
        <p className="text-sm font-semibold">Şablon seçin</p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Mesaj şablonu">
          {SABLONLAR.map((x) => (
            <button
              key={x.kod}
              type="button"
              aria-pressed={x.kod === secili}
              onClick={() => setSecili(x.kod)}
              className={cn(
                'rounded-xl px-3.5 py-2 text-sm transition-[color,box-shadow] outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
                x.kod === secili ? 'font-medium text-primary-accent neu-inset-sm' : 'bg-card text-muted-foreground shadow-xs hover:text-foreground',
              )}
            >
              {x.ad}
            </button>
          ))}
        </div>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-2xl p-4 text-sm neu-inset-sm">
          <dt className="text-muted-foreground">Alıcı</dt>
          <dd className="text-right">Ayşe Karaca (veli)</dd>
          <dt className="text-muted-foreground">Öğrenci</dt>
          <dd className="text-right">Mira Karaca</dd>
          <dt className="text-muted-foreground">Kanal</dt>
          <dd className="text-right">WhatsApp</dd>
        </dl>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Ad, ders, tarih, saat ve kalan hak kayıtlardan gelir. Gönder dediğinizde WhatsApp mesaj hazır açılır.
        </p>
      </div>

      {/* Sohbet önizlemesi */}
      <div className="mx-auto w-full max-w-sm rounded-[2rem] bg-card p-2.5 shadow-xl">
        <div className="rounded-[1.6rem] p-4 neu-inset-sm">
          <div className="flex items-center gap-2.5 border-b border-border/60 pb-3">
            <span className="flex size-9 items-center justify-center rounded-full bg-primary/25 text-xs font-semibold text-primary-accent">
              AK
            </span>
            <span className="flex flex-col">
              <span className="text-sm font-medium">Ayşe Karaca</span>
              <span className="text-xs text-muted-foreground">Mira’nın velisi</span>
            </span>
          </div>
          <div className="flex min-h-48 flex-col justify-end pt-4">
            <p
              key={sablon.kod}
              className="ml-auto max-w-[88%] animate-in rounded-2xl rounded-br-md bg-emerald-600/10 px-3.5 py-2.5 text-sm leading-relaxed fade-in-0 slide-in-from-bottom-1 duration-300 motion-reduce:animate-none"
            >
              {sablon.metin}
              <span className="mt-1 flex items-center justify-end gap-0.5 text-[10px] text-muted-foreground">
                10:42
                <Check className="size-3" aria-hidden />
              </span>
            </p>
          </div>
          <div className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-sm font-medium text-white shadow-xs">
            <MessageCircle className="size-4" aria-hidden />
            WhatsApp’ta gönder
          </div>
        </div>
      </div>
    </Pano>
  )
}

