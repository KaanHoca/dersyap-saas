/** Mesaj ekranlarının ortak etiketleri ve yardımcıları (sunucu ve istemci). */

export const OLAY_ETIKETLERI: Record<string, string> = {
  session_cancelled: 'Ders iptali',
  makeup_scheduled: 'Telafi dersi',
  lesson_reminder: 'Ders hatırlatma',
  package_low: 'Paket hakkı azaldı',
  installment_overdue: 'Gecikmiş taksit',
}

export const KANAL_ETIKETLERI: Record<string, string> = {
  sms: 'SMS',
  email: 'E-posta',
  whatsapp: 'WhatsApp',
}

export const DURUM_ETIKETLERI: Record<string, string> = {
  queued: 'Kuyrukta',
  sent: 'Gönderildi',
  failed: 'Başarısız',
  cancelled: 'İptal',
}

export const YER_TUTUCULAR: { anahtar: string; aciklama: string }[] = [
  { anahtar: '{{alici}}', aciklama: 'Alıcının adı' },
  { anahtar: '{{ogrenci}}', aciklama: 'Öğrencinin adı' },
  { anahtar: '{{ders}}', aciklama: 'Ders ya da grup adı' },
  { anahtar: '{{tarih}}', aciklama: 'Ders tarihi' },
  { anahtar: '{{saat}}', aciklama: 'Ders saati' },
  { anahtar: '{{ogretmen}}', aciklama: 'Öğretmenin adı' },
  { anahtar: '{{not}}', aciklama: 'İptal nedeni / not' },
  { anahtar: '{{paket}}', aciklama: 'Ders paketi adı' },
  { anahtar: '{{kalan}}', aciklama: 'Kalan ders hakkı' },
  { anahtar: '{{vade}}', aciklama: 'Taksit vadesi' },
  { anahtar: '{{tutar}}', aciklama: 'Taksit tutarı' },
  { anahtar: '{{kurum}}', aciklama: 'Kurum adı' },
]

/** Telefonu wa.me biçimine çevirir: yalnız rakam, Türkiye alan kodu 90. */
export function whatsappNumarasi(phone: string | null | undefined): string | null {
  if (!phone) return null
  const digits = phone.replace(/[^0-9]/g, '')
  if (!digits) return null
  if (digits.startsWith('0')) return `90${digits.slice(1)}`
  if (digits.length === 10) return `90${digits}`
  return digits
}
