/**
 * Haftalık çizelge: öğretmenin haftasını gün × saat ızgarasında gösterir
 * (kursların E-tablo çizelgesinin karşılığı). Saf yardımcılar; hem sunucu hem
 * istemci kullanır.
 */
import { addDaysToKey, isoWeekdayOfKey } from '@/lib/schedule'

/**
 * Eski zamanlama ayarı `work_days` → açık ISO günleri (1 = Pazartesi).
 * Yeni ayar `open_days`; bu yalnız onu kaydetmemiş kurumlar için yedek.
 */
export const CALISMA_GUNLERI: Record<string, number[]> = {
  mon_fri: [1, 2, 3, 4, 5],
  mon_sat: [1, 2, 3, 4, 5, 6],
  all: [1, 2, 3, 4, 5, 6, 7],
}

/** "09:00" → 9 (geçersizse yedek). */
export function saatNo(t: string | null | undefined, yedek: number): number {
  const m = /^(\d{1,2}):/.exec(t ?? '')
  const n = m ? Number(m[1]) : NaN
  return Number.isInteger(n) && n >= 0 && n <= 24 ? n : yedek
}

/** Çizelge satırları: başlangıç saatinden bitişten bir önceki saate kadar. */
export function saatSatirlari(bas: number, bit: number): number[] {
  const out: number[] = []
  for (let h = bas; h < Math.max(bit, bas + 1); h++) out.push(h)
  return out
}

export const saatMetni = (h: number, dk = 0) => `${String(h).padStart(2, '0')}:${String(dk).padStart(2, '0')}`

/** Bugünden itibaren verilen haftagününe denk gelen ilk tarih (bugün dahil). */
export function ilkTarih(bugun: string, gun: number): string {
  const fark = (gun - isoWeekdayOfKey(bugun) + 7) % 7
  return addDaysToKey(bugun, fark)
}

/** "HH:MM" + dakika → "HH:MM" (gün içinde kalır). */
export function dakikaEkle(t: string, dk: number): string {
  const [h, m] = t.split(':').map(Number)
  const x = Math.min(h! * 60 + m! + dk, 24 * 60 - 1)
  return saatMetni(Math.floor(x / 60), x % 60)
}

/** Izgaradaki bir ders kutusu. */
export type CizelgeDersi = {
  key: string
  gun: number
  bas: string
  bit: string
  /** Bireysel derste öğrenci adı, grup dersinde grup adı. */
  baslik: string
  bolum: string | null
  oda: string | null
  renk: string | null
  grup: boolean
  ogrenciSayisi: number
  href: string | null
  /** "12 Ara'dan itibaren", "İptal", "Telafi" gibi kısa not. */
  not: string | null
  durum: 'normal' | 'iptal' | 'telafi' | 'yapildi' | 'gelecek'
  /** Sabit programda sürükleyip kalıcı saat değişikliği için (yalnız bireysel ders). */
  tasi?: {
    seriId: string
    grupId: string
    ogrenciId: string
    odaId: string | null
    /** Kuralın başladığı tarih; değişiklik bundan önce başlayamaz. */
    baslangic: string
  }
}

export type CizelgeGunu = {
  iso: number
  ad: string
  /** Hafta görünümünde tarih (YYYY-MM-DD); sabit programda yok. */
  tarih: string | null
  tatil: string | null
  /** Gri kapatılan gün: kurum kapalı ya da öğretmenin sabit izin günü. */
  kapali: 'kurum' | 'izin' | null
}
