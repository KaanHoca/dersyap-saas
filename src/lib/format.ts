/**
 * Türkçe biçimlendirme yardımcıları.
 *
 * Intl API'si sunucu ve istemcide aynı sonucu verir; elle yazılmış
 * biçimlendirme hidrasyon uyuşmazlığı yaratır.
 */

const dateFormatter = new Intl.DateTimeFormat('tr-TR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

const dateTimeFormatter = new Intl.DateTimeFormat('tr-TR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

const longDateFormatter = new Intl.DateTimeFormat('tr-TR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  weekday: 'long',
})

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return '—'
  return dateFormatter.format(new Date(value))
}

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return '—'
  return dateTimeFormatter.format(new Date(value))
}

export function formatLongDate(value: string | Date | null | undefined): string {
  if (!value) return '—'
  return longDateFormatter.format(new Date(value))
}

export function formatCurrency(
  amount: number | null | undefined,
  currency = 'TRY',
): string {
  if (amount === null || amount === undefined) return '—'
  return new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(amount)
}

/** 5551234567 → 0555 123 45 67 */
export function formatPhone(value: string | null | undefined): string {
  if (!value) return '—'
  const digits = value.replace(/[^0-9]/g, '')
  const local = digits.length === 11 && digits.startsWith('0') ? digits.slice(1) : digits

  if (local.length !== 10) return value

  return `0${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6, 8)} ${local.slice(8)}`
}

/** Formdan gelen telefonu saklamadan önce sadeleştirir. */
export function normalizePhone(value: string | null | undefined): string | null {
  if (!value) return null
  const digits = value.replace(/[^0-9]/g, '')
  if (digits.length === 0) return null
  return digits.length === 11 && digits.startsWith('0') ? digits.slice(1) : digits
}
