import type { z } from 'zod'

/** Sunucu action'larının ortak dönüş tipi (form dialog'ları). */
export type FormState = {
  error?: string
  fieldErrors?: Record<string, string>
  success?: boolean
}

export type Sonuc = { error?: string; success?: boolean }

export const emptyNull = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? null : v)

export function fieldErrors(e: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {}
  for (const i of e.issues) {
    const f = i.path[0]
    if (typeof f === 'string' && !out[f]) out[f] = i.message
  }
  return out
}

/** Postgres/PostgREST hata kodundan kullanıcıya gösterilebilir mesaj. */
export function hataMesaji(
  error: { code?: string; message?: string },
  varsayilan: string,
): string {
  if (error.code === '42501' || error.code === 'PGRST301') return 'Bu işlem için yetkiniz yok.'
  if (error.code === 'P0001' || error.code === '22023') return error.message || varsayilan
  return varsayilan
}

/** "Enstrüman: yok" seçimi için Select sentinel değeri. */
export const HEPSI = 'none'

export const SONUC_ETIKETLERI: Record<string, string> = {
  pending: 'Bekliyor',
  distinction: 'Pekiyi / Distinction',
  merit: 'İyi / Merit',
  pass: 'Geçti',
  fail: 'Kaldı',
  absent: 'Girmedi',
}

export const KURUM_ETIKETLERI: Record<string, string> = {
  internal: 'Kurum içi',
  abrsm: 'ABRSM',
  trinity: 'Trinity',
  conservatory: 'Konservatuvar',
  other: 'Diğer',
}

export const DURUM_ETIKETLERI: Record<string, string> = {
  assigned: 'Verildi',
  learning: 'Çalışılıyor',
  completed: 'Tamamlandı',
  performed: 'Sahnede çalındı',
}
