/**
 * Takvim/ders programı yardımcıları.
 *
 * ISO gün numarası (1=Pazartesi ... 7=Pazar) veritabanıyla tutarlı.
 */

export const WEEKDAYS = [
  { value: 1, label: 'Pazartesi', short: 'Pzt' },
  { value: 2, label: 'Salı', short: 'Sal' },
  { value: 3, label: 'Çarşamba', short: 'Çar' },
  { value: 4, label: 'Perşembe', short: 'Per' },
  { value: 5, label: 'Cuma', short: 'Cum' },
  { value: 6, label: 'Cumartesi', short: 'Cmt' },
  { value: 7, label: 'Pazar', short: 'Paz' },
] as const

export function weekdayLabel(iso: number): string {
  return WEEKDAYS.find((d) => d.value === iso)?.label ?? '—'
}

export function weekdayShort(iso: number): string {
  return WEEKDAYS.find((d) => d.value === iso)?.short ?? '—'
}

/** "18:00:00" veya "18:00" → "18:00" */
export function formatTime(time: string | null | undefined): string {
  if (!time) return '—'
  return time.slice(0, 5)
}

/** timestamptz → kurumun yerel saatiyle "HH:MM". Intl ile hidrasyon güvenli. */
const timeFormatter = new Intl.DateTimeFormat('tr-TR', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Istanbul',
})

export function formatSessionTime(iso: string): string {
  return timeFormatter.format(new Date(iso))
}

/** Bir haftanın Pazartesi'sini (yerel) döndürür. */
export function startOfWeek(date: Date): Date {
  const d = new Date(date)
  const day = d.getDay() // 0=Pazar
  const diff = day === 0 ? -6 : 1 - day
  d.setDate(d.getDate() + diff)
  d.setHours(0, 0, 0, 0)
  return d
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date)
  d.setDate(d.getDate() + days)
  return d
}

/** Date → 'YYYY-MM-DD' (yerel) */
export function toDateKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

// --- Haftalık takvim hesabı -------------------------------------------------
// Türkiye 2016'dan beri sabit UTC+3 (yaz saati yok), bu yüzden İstanbul yerel
// saatini +180 dk sabit ofsetle güvenle hesaplayabiliyoruz.
const IST_OFFSET_MS = 180 * 60 * 1000

const istDateKeyFmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Istanbul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** timestamptz/Date → İstanbul yerel gününün 'YYYY-MM-DD' anahtarı. */
export function istanbulDateKey(date: Date | string): string {
  return istDateKeyFmt.format(new Date(date))
}

export type WeekDay = { key: string; date: Date; iso: number; isToday: boolean }

export type Week = {
  days: WeekDay[]
  /** Sorgu aralığı (UTC) — [start, end) */
  startUtc: Date
  endUtc: Date
  /** Önceki/sonraki haftaya götüren ?hafta= değerleri */
  prevKey: string
  nextKey: string
  todayKey: string
}

/**
 * Verilen gün anahtarının (ya da bugünün) haftasını üretir. Pazartesi başlar.
 * Sınırlar İstanbul gece yarısına göre UTC'ye çevrilir.
 */
export function buildWeek(baseKey: string | undefined, nowUtc: Date): Week {
  const todayKey = istanbulDateKey(nowUtc)
  const base = baseKey && /^\d{4}-\d{2}-\d{2}$/.test(baseKey) ? baseKey : todayKey

  const [by, bm, bd] = base.split('-').map(Number)
  // base gününü İstanbul gece yarısı UTC anına çevir
  const baseUtcMidnight = new Date(Date.UTC(by!, bm! - 1, bd!) - IST_OFFSET_MS)
  // Bu anın İstanbul haftagününü bul (1=Pzt..7=Paz)
  const istDow = ((new Date(baseUtcMidnight.getTime() + IST_OFFSET_MS).getUTCDay() + 6) % 7) + 1
  const monday = new Date(baseUtcMidnight.getTime() - (istDow - 1) * 86400000)

  const days: WeekDay[] = []
  for (let i = 0; i < 7; i++) {
    const dayStart = new Date(monday.getTime() + i * 86400000)
    const key = istanbulDateKey(dayStart)
    days.push({ key, date: dayStart, iso: i + 1, isToday: key === todayKey })
  }

  const endUtc = new Date(monday.getTime() + 7 * 86400000)
  const prevMonday = new Date(monday.getTime() - 7 * 86400000)
  const nextMonday = endUtc

  return {
    days,
    startUtc: monday,
    endUtc,
    prevKey: istanbulDateKey(prevMonday),
    nextKey: istanbulDateKey(nextMonday),
    todayKey,
  }
}

const dayHeaderFmt = new Intl.DateTimeFormat('tr-TR', {
  timeZone: 'Europe/Istanbul',
  day: 'numeric',
  month: 'short',
})

export function dayHeaderLabel(date: Date): string {
  return dayHeaderFmt.format(date)
}

const rangeLabelFmt = new Intl.DateTimeFormat('tr-TR', {
  timeZone: 'Europe/Istanbul',
  day: 'numeric',
  month: 'long',
})

export function weekRangeLabel(week: Week): string {
  const first = week.days[0]!.date
  const last = week.days[6]!.date
  return `${rangeLabelFmt.format(first)} – ${rangeLabelFmt.format(last)}`
}

// --- İstanbul yerel tarih/saat ↔ UTC -----------------------------------------

/** 'YYYY-MM-DD' + 'HH:MM' (İstanbul yerel) → UTC Date. Geçersizse null. */
export function istanbulToUtc(dateKey: string, time: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !/^\d{2}:\d{2}/.test(time)) return null
  const [y, m, d] = dateKey.split('-').map(Number)
  const [hh, mm] = time.split(':').map(Number)
  const ms = Date.UTC(y!, m! - 1, d!, hh!, mm!) - IST_OFFSET_MS
  const out = new Date(ms)
  return Number.isNaN(out.getTime()) ? null : out
}

/** timestamptz → İstanbul yerel 'HH:MM' (form alanları için). */
export function istanbulTimeKey(date: Date | string): string {
  const t = new Date(new Date(date).getTime() + IST_OFFSET_MS)
  return `${String(t.getUTCHours()).padStart(2, '0')}:${String(t.getUTCMinutes()).padStart(2, '0')}`
}

/** İki an arasındaki dakika. */
export function minutesBetween(start: Date | string, end: Date | string): number {
  return Math.round((new Date(end).getTime() - new Date(start).getTime()) / 60000)
}

/** 'YYYY-MM-DD' gün anahtarına gün ekler (İstanbul takvimiyle). */
export function addDaysToKey(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split('-').map(Number)
  const t = new Date(Date.UTC(y!, m! - 1, d!) + days * 86400000)
  return t.toISOString().slice(0, 10)
}

/** 'YYYY-MM-DD' gününün ISO haftagünü (1=Pzt..7=Paz). */
export function isoWeekdayOfKey(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number)
  return ((new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay() + 6) % 7) + 1
}
