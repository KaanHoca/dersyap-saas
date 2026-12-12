/**
 * Ders hesabı (ders başı ücret): ders yapıldıkça öğrencinin o dersteki hesabına
 * yazılır, veli istediği kadar dersi öder. Ödenen adet yapılan dersleri en
 * eskiden kapatır; artanı peşin ödenmiş derstir. Hesap veritabanında
 * (`lesson_accounts`, `lesson_account_detail`, `pay_lessons`) tutulur.
 */

/** Öğrenci × ders başına özet (`lesson_accounts` satırı). */
export type DersHesabi = {
  student_id: string
  student_name: string
  class_group_id: string
  group_name: string
  group_type: string
  /** Dersin güncel ücreti; tanımsızsa null. */
  fee: number | null
  lessons_done: number
  lessons_paid: number
  unpaid_count: number
  unpaid_amount: number
  /** Ücreti tanımlı olmadan yapılmış, ödenmemiş ders sayısı. */
  unpriced_count: number
  prepaid_count: number
  paid_total: number
  last_paid_at: string | null
  last_lesson_at: string | null
}

export type HesapDersi = {
  session_id: string
  starts_at: string
  reason: 'attended' | 'no_show' | 'late_cancel'
  amount: number | null
  paid: boolean
}

export type HesapOdemesi = {
  id: string
  paid_at: string
  amount: number
  lesson_count: number
  method: string
  reference: string | null
  notes: string | null
}

export type HesapDokumu = {
  fee: number | null
  paid_count: number
  /** Yeniden eskiye. */
  lessons: HesapDersi[]
  /** Yeniden eskiye. */
  payments: HesapOdemesi[]
}

export const DERS_GEREKCESI: Record<HesapDersi['reason'], string> = {
  attended: 'Derse geldi',
  no_show: 'Gelmedi',
  late_cancel: 'Geç iptal',
}

/**
 * N ders ödenirse tutar: önce ödenmemiş dersler (en eskiden, yazıldıkları
 * ücretle), artanı bugünkü ücretle peşin. Ücreti bilinmeyen ders varsa null.
 * Veritabanındaki `pay_lessons` hesabının ekrandaki önizlemesi.
 */
export function odemeTutari(dokum: HesapDokumu, adet: number): { tutar: number | null; borc: number; pesin: number } {
  const odenmemis = dokum.lessons.filter((d) => !d.paid).reverse() // eskiden yeniye
  const kapanan = odenmemis.slice(0, adet)
  const pesin = Math.max(adet - kapanan.length, 0)
  let tutar: number | null = 0
  for (const d of kapanan) {
    const f = d.amount ?? dokum.fee
    if (f === null) { tutar = null; break }
    tutar += Number(f)
  }
  if (tutar !== null && pesin > 0) tutar = dokum.fee === null ? null : tutar + pesin * Number(dokum.fee)
  return { tutar: tutar === null ? null : Math.round(tutar * 100) / 100, borc: kapanan.length, pesin }
}
