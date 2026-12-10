/**
 * Kurulum sihirbazı tanımları.
 *
 * Her sektörün sihirbazı iki parçadan oluşur:
 *  1. İhtiyaç soruları (sayfa sayfa). Cevaplar `etki()` ile modül/özellik/ayar
 *     değişikliklerine çevrilir ve kurumun modül yapılandırmasına uygulanır.
 *  2. İlk veriler: branş, derslik, öğretmen, ücret adımları. Hangilerinin
 *     gösterileceği kurumda açık olan modül ve özelliklere göre belirlenir.
 *
 * Sorular kodda tanımlıdır (src/lib/onboarding/sektorler/). Yeni sektöre
 * sihirbaz eklemek = yeni bir dosya + `SIHIRBAZLAR` kaydı. Tanımı olmayan
 * sektörler ihtiyaç sorularını atlar, yalnız ilk veri adımlarını görür.
 */

export type Cevap = string | string[]
export type Cevaplar = Record<string, Cevap>

export type Secenek = {
  value: string
  label: string
  aciklama?: string
}

export type Soru = {
  id: string
  baslik: string
  aciklama?: string
  /** tek: tek seçim; coklu: birden çok seçim (hiçbiri de olabilir). */
  tur: 'tek' | 'coklu'
  /** coklu sorularda en az bir seçim zorunlu. */
  enAzBir?: boolean
  secenekler: Secenek[]
  /** Sektör şablonundaki duruma karşılık gelen öntanımlı cevap. */
  varsayilan: Cevap
  /** Yalnız koşul sağlanırsa sorulur (önceki cevaplara göre). */
  kosul?: (c: Cevaplar) => boolean
}

export type IhtiyacSayfasi = {
  /** Adım kimliği: küçük harf, rakam, - ve _ (veritabanı bunu doğrular). */
  id: string
  baslik: string
  aciklama: string
  sorular: Soru[]
}

/** Cevapların kurum yapılandırmasına etkisi. */
export type Etki = {
  /** modül kodu → açık/kapalı */
  moduller: Record<string, boolean>
  /** "modül.anahtar" → açık/kapalı */
  ozellikler: Record<string, boolean>
  /** modül kodu → { ayar anahtarı: değer } */
  ayarlar: Record<string, Record<string, unknown>>
}

export type PaketOnerisi = { name: string; lessonCount: number; sessionMinutes: number }

export type SektorSihirbazi = {
  ihtiyaclar: IhtiyacSayfasi[]
  etki: (c: Cevaplar) => Etki
  oneriler: {
    branslar: string[]
    derslikler: string[]
    paketler: PaketOnerisi[]
  }
}

export function bosEtki(): Etki {
  return { moduller: {}, ozellikler: {}, ayarlar: {} }
}

/** Ayar ekler: etki.ayarlar[modul][anahtar] = deger */
export function ayar(e: Etki, modul: string, anahtar: string, deger: unknown) {
  e.ayarlar[modul] = { ...(e.ayarlar[modul] ?? {}), [anahtar]: deger }
}

/** Çoklu cevabı diziye çevirir (yoksa boş dizi). */
export function liste(c: Cevaplar, id: string): string[] {
  const v = c[id]
  return Array.isArray(v) ? v : typeof v === 'string' ? [v] : []
}

/** Tek cevap (yoksa undefined). */
export function tek(c: Cevaplar, id: string): string | undefined {
  const v = c[id]
  return typeof v === 'string' ? v : undefined
}

/** Cevap verilmiş mi? Etki yalnız cevaplanan sorulardan üretilir. */
export function cevaplandi(c: Cevaplar, id: string): boolean {
  return c[id] !== undefined
}

/** Sorunun şu cevaplara göre sorulup sorulmayacağı. */
export function soruGorunur(s: Soru, c: Cevaplar): boolean {
  return s.kosul ? s.kosul(c) : true
}
