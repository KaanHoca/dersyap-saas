'use client'

import { useEffect, useState } from 'react'
import {
  CalendarClock,
  Check,
  HandCoins,
  MessageCircle,
  PauseCircle,
  ReceiptText,
  UserPlus,
  Wallet,
  type LucideIcon,
} from 'lucide-react'

import { cn } from '@/lib/utils'

/*
 * Açılış fotoğrafının üzerinde, uygulamada gün içinde olan şeyleri anlatan
 * küçük bildirimler: fotoğrafın farklı noktalarında belirip kaybolurlar.
 * Her kart kendi ömrünü tek bir CSS animasyonuyla (belir → bekle → kaybol)
 * yaşar; yeni kart ARALIK'ta bir eklenir, aynı anda en fazla iki kart görünür.
 * Hareket azaltma tercihi açıksa ilk iki kart sabit durur.
 */

const OMUR = 4200 // ms: globals.css'teki tanitim-bildirim animasyonunun süresi
const ARALIK = 2100 // ms
const BASLANGIC = 300 // ms: ilk kartın sayfa açıldıktan sonra belirmesi

type Olay = { ikon: LucideIcon; ton: 'yesil' | 'mavi' | 'amber'; baslik: string; ayrinti: string }

const OLAYLAR: Olay[] = [
  { ikon: Check, ton: 'yesil', baslik: 'Yoklama alındı', ayrinti: 'Elif Yıldız · Piyano, 15:00' },
  { ikon: ReceiptText, ton: 'mavi', baslik: 'Veli hesabına yazıldı', ayrinti: 'Şan dersi · ₺800' },
  { ikon: Wallet, ton: 'yesil', baslik: 'Tahsilat kaydedildi', ayrinti: 'Ayşe Karaca · ₺3.200 havale' },
  { ikon: CalendarClock, ton: 'amber', baslik: 'Telafi dersi planlandı', ayrinti: 'Kerem Polat · Salı 16:00' },
  { ikon: UserPlus, ton: 'mavi', baslik: 'Yeni öğrenci kaydı', ayrinti: 'Mira Karaca · Piyano deneme dersi' },
  { ikon: MessageCircle, ton: 'yesil', baslik: 'Veliye mesaj hazır', ayrinti: 'Yarınki ders hatırlatması · WhatsApp' },
  { ikon: HandCoins, ton: 'mavi', baslik: 'Hak ediş hazır', ayrinti: 'Selin Arıkan · ₺7.200' },
  { ikon: PauseCircle, ton: 'amber', baslik: 'Kayıt donduruldu', ayrinti: 'Can Aydın · 1–15 Şubat' },
]

/** Fotoğrafın kenarlarında dört nokta; ardışık iki kart hep birbirinden uzak düşer. */
const KONUMLAR = [
  '-top-4 right-3 sm:-right-6',
  '-bottom-5 left-3 sm:-left-6',
  'bottom-[22%] right-3 sm:-right-8',
  'top-[30%] left-3 sm:-left-10',
]

export function CanliAkis() {
  // Görünen kartlar: son-2, son-1, son (en eskisi o sırada çoktan kaybolmuştur).
  const [son, setSon] = useState(1)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const ilerle = () => {
      if (!document.hidden) setSon((s) => s + 1)
    }
    // İlk iki kart BASLANGIC ve BASLANGIC + ARALIK'ta belirir; n. kart BASLANGIC + n·ARALIK'ta eklenir.
    let aralikli = 0
    const ilk = window.setTimeout(() => {
      ilerle()
      aralikli = window.setInterval(ilerle, ARALIK)
    }, BASLANGIC + 2 * ARALIK)
    return () => {
      window.clearTimeout(ilk)
      window.clearInterval(aralikli)
    }
  }, [])

  const kartlar = [son - 2, son - 1, son].filter((n) => n >= 0)

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      {kartlar.map((n) => {
        const olay = OLAYLAR[n % OLAYLAR.length]
        return (
          <div
            key={n}
            // İlk iki kart sayfa açılırken art arda gelsin.
            style={{ animationDuration: `${OMUR}ms`, animationDelay: n <= 1 ? `${BASLANGIC + n * ARALIK}ms` : undefined }}
            className={cn(
              'absolute flex items-center gap-3 rounded-2xl bg-card px-4 py-3 shadow-lg',
              'animate-[tanitim-bildirim_ease-in-out_both] motion-reduce:animate-none',
              KONUMLAR[n % KONUMLAR.length],
            )}
          >
            <span
              className={cn(
                'flex size-8 shrink-0 items-center justify-center rounded-full',
                olay.ton === 'yesil' && 'bg-emerald-600/10 text-emerald-700 dark:text-emerald-300',
                olay.ton === 'mavi' && 'bg-primary/20 text-primary-accent',
                olay.ton === 'amber' && 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
              )}
            >
              <olay.ikon className="size-4" strokeWidth={2.25} />
            </span>
            <span className="flex flex-col">
              <span className="text-sm font-medium whitespace-nowrap">{olay.baslik}</span>
              <span className="text-xs whitespace-nowrap text-muted-foreground">{olay.ayrinti}</span>
            </span>
          </div>
        )
      })}
    </div>
  )
}
