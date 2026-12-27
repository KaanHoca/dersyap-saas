'use client'

import { useState, type ReactNode } from 'react'
import { Check } from 'lucide-react'

import { cn } from '@/lib/utils'

/*
 * Ana sayfadaki "Veli nasıl öder?" örneği. Uygulamadaki Ders Hesapları kuralını
 * veritabanına bağlanmadan gösterir: ödeme ders adedi olarak girilir, en eski
 * borçlu dersten başlayarak kapatır, artanı gelecek derslere peşin sayılır.
 */

type Secim = 'ders' | 'borc' | 'pesin'

const UCRET = 800
const YAPILAN = ['2 Ara', '9 Ara', '16 Ara', '23 Ara']
const GELECEK = ['30 Ara', '6 Oca', '13 Oca', '20 Oca', '27 Oca', '3 Şub']

const SECENEKLER: { kod: Secim; ad: string; adet: number }[] = [
  { kod: 'ders', ad: 'Yalnız bir ders', adet: 1 },
  { kod: 'borc', ad: 'Birikmiş borcun tamamı', adet: YAPILAN.length },
  { kod: 'pesin', ad: 'Önden 10 ders', adet: YAPILAN.length + GELECEK.length },
]

const tl = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 })

export function OdemeDemo() {
  const [secim, setSecim] = useState<Secim | null>(null)
  const adet = SECENEKLER.find((s) => s.kod === secim)?.adet ?? 0

  // En eski dersten başlayarak kapat: ilk `adet` ders ödenmiş sayılır.
  const borcAdet = Math.max(YAPILAN.length - adet, 0)
  const pesinAdet = Math.max(adet - YAPILAN.length, 0)

  const aciklama =
    secim === null
      ? 'Nehir dört derse geldi, henüz ödeme yapılmadı. Bir ödeme seçin.'
      : secim === 'ders'
        ? 'Ödeme en eski dersten başlar: 2 Aralık dersi kapandı, üç ders borçta bekliyor.'
        : secim === 'borc'
          ? 'Yapılan dört dersin hepsi kapandı; hesapta borç da peşin de yok.'
          : 'Dördü yapılan derslere sayıldı, altısı peşin olarak sıradaki dersleri bekliyor.'

  return (
    <div className="rounded-3xl bg-card p-5 shadow-xl sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold">Nehir Aksoy · Şan</p>
          <p className="text-xs text-muted-foreground">Ders ücreti {tl.format(UCRET)}, haftada bir</p>
        </div>
        <Durum borc={borcAdet} pesin={pesinAdet} />
      </div>

      {/* Ödeme seçimi */}
      <div className="mt-6">
        <p className="text-xs font-medium text-muted-foreground">Veli ne kadar ödedi? Ödemeyi kurum kaydeder.</p>
        <div className="mt-2 flex flex-wrap gap-1 rounded-2xl p-1 neu-inset-sm sm:inline-flex" role="group" aria-label="Ödeme seçimi">
          {SECENEKLER.map((s) => {
            const aktif = s.kod === secim
            return (
              <button
                key={s.kod}
                type="button"
                aria-pressed={aktif}
                onClick={() => setSecim(aktif ? null : s.kod)}
                className={cn(
                  'flex flex-1 flex-col items-start rounded-xl px-3.5 py-2 text-left text-sm transition-[color,box-shadow] outline-none focus-visible:ring-2 focus-visible:ring-ring/50 sm:flex-none',
                  aktif ? 'bg-card text-primary-accent shadow-xs' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <span className="font-medium">{s.ad}</span>
                <span className="text-xs tabular-nums opacity-80">
                  {s.adet} ders · {tl.format(s.adet * UCRET)}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Dersler: yapılanlar ve gelecekler */}
      <div className="mt-7 flex flex-col gap-5">
        <DersGrubu baslik="Yapılan dersler">
          {YAPILAN.map((tarih, i) => (
            <DersHucresi key={tarih} tarih={tarih} durum={i < adet ? 'odendi' : 'borc'} />
          ))}
        </DersGrubu>
        <DersGrubu baslik="Gelecek dersler">
          {GELECEK.map((tarih, i) => (
            <DersHucresi key={tarih} tarih={tarih} durum={i < pesinAdet ? 'pesin' : 'bos'} />
          ))}
        </DersGrubu>
      </div>

      <p aria-live="polite" className="mt-6 text-sm leading-relaxed">
        {aciklama}
        {secim === 'pesin' && (
          <span className="mt-1 block text-muted-foreground">
            Ocak’ta ders ücreti artsa bile peşin ödenen altı ders {tl.format(UCRET)}’den sayılır.
          </span>
        )}
      </p>
    </div>
  )
}

function Durum({ borc, pesin }: { borc: number; pesin: number }) {
  const [metin, sinif] =
    borc > 0
      ? [`${borc} ders borç · ${tl.format(borc * UCRET)}`, 'bg-destructive/10 text-destructive']
      : pesin > 0
        ? [`${pesin} ders peşin`, 'bg-primary/20 text-primary-accent']
        : ['Hesap kapalı', 'bg-emerald-600/10 text-emerald-700 dark:text-emerald-300']
  return (
    <span aria-live="polite" className={cn('rounded-full px-3 py-1 text-sm font-medium tabular-nums transition-colors', sinif)}>
      {metin}
    </span>
  )
}

function DersGrubu({ baslik, children }: { baslik: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-2 text-xs font-medium text-muted-foreground">{baslik}</p>
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-6">{children}</ul>
    </div>
  )
}

type HucreDurumu = 'odendi' | 'borc' | 'pesin' | 'bos'

const HUCRE_ETIKETI: Record<HucreDurumu, string> = {
  odendi: 'Ödendi',
  borc: 'Borç',
  pesin: 'Peşin',
  bos: 'Ödenmedi',
}

function DersHucresi({ tarih, durum }: { tarih: string; durum: HucreDurumu }) {
  return (
    <li
      className={cn(
        'flex h-16 flex-col justify-between rounded-xl px-2.5 py-2 text-xs transition-[background-color,box-shadow,color] duration-300',
        durum === 'odendi' && 'bg-emerald-600/[0.08] shadow-xs',
        durum === 'borc' && 'outline-1 -outline-offset-1 outline-dashed outline-destructive/45',
        durum === 'pesin' && 'bg-primary/15 shadow-xs',
        durum === 'bos' && 'neu-inset-sm',
      )}
    >
      <span className="font-medium tabular-nums">{tarih}</span>
      <span
        className={cn(
          'flex items-center gap-1',
          durum === 'odendi' && 'text-emerald-700 dark:text-emerald-300',
          durum === 'borc' && 'text-destructive',
          durum === 'pesin' && 'text-primary-accent',
          durum === 'bos' && 'text-muted-foreground',
        )}
      >
        {durum === 'odendi' && <Check className="size-3" strokeWidth={3} aria-hidden />}
        {HUCRE_ETIKETI[durum]}
      </span>
    </li>
  )
}
