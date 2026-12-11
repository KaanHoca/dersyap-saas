import { ayar, cevaplandi, liste, tek, type Cevaplar, type Etki, type IhtiyacSayfasi } from './tanim'

/** Eski tek seçimli cevaplar (önceki kurulumlar) → açık günler. */
const ESKI_GUNLER: Record<string, string[]> = {
  mon_fri: ['1', '2', '3', '4', '5'],
  mon_sat: ['1', '2', '3', '4', '5', '6'],
  all: ['1', '2', '3', '4', '5', '6', '7'],
}

/**
 * Çalışma saatleri: haftalık çizelgenin satırları (saat aralığı), sütunları
 * (günler) ve çizelgeden ders eklerken önerilen süre. Tüm sektörlerde sorulur.
 */
export const calismaSaatleri: IhtiyacSayfasi = {
  id: 'calisma-saatleri',
  baslik: 'Çalışma saatleri',
  aciklama:
    'Haftalık çizelge buna göre kurulur: her öğretmenin haftası 7 gün ve saat kutucuklarından oluşur. Kapalı günler herkes için izinli sayılır ve gri görünür; öğretmenlerin kendi izin günlerini öğretmen eklerken seçebilirsiniz.',
  sorular: [
    {
      id: 'calisma_gunleri',
      baslik: 'Kurum hangi günler açık?',
      aciklama: 'Seçmediğiniz günler kapalı sayılır; o günlere ders eklenmez.',
      tur: 'coklu',
      enAzBir: true,
      varsayilan: ['1', '2', '3', '4', '5', '6'],
      secenekler: [
        { value: '1', label: 'Pazartesi' },
        { value: '2', label: 'Salı' },
        { value: '3', label: 'Çarşamba' },
        { value: '4', label: 'Perşembe' },
        { value: '5', label: 'Cuma' },
        { value: '6', label: 'Cumartesi' },
        { value: '7', label: 'Pazar' },
      ],
    },
    {
      id: 'calisma_saatleri',
      baslik: 'Dersler hangi saatler arasında?',
      aciklama: 'İlk dersin başladığı ve son dersin bittiği saat. Sonradan ayarlardan değiştirilebilir.',
      tur: 'tek',
      varsayilan: '09-21',
      secenekler: [
        { value: '08-20', label: '08:00 – 20:00' },
        { value: '09-18', label: '09:00 – 18:00' },
        { value: '09-21', label: '09:00 – 21:00' },
        { value: '10-22', label: '10:00 – 22:00' },
        { value: '13-21', label: '13:00 – 21:00', aciklama: 'Okul çıkışı ve akşam dersleri.' },
      ],
    },
    {
      id: 'ders_suresi',
      baslik: 'Bir ders kaç dakika sürüyor?',
      aciklama: 'Saatin kalanı aradır (ör. 45 dakika ders, 15 dakika ara). Öğrenci bazında değiştirilebilir.',
      tur: 'tek',
      varsayilan: '45',
      secenekler: [
        { value: '30', label: '30 dakika' },
        { value: '40', label: '40 dakika' },
        { value: '45', label: '45 dakika' },
        { value: '60', label: '60 dakika' },
      ],
    },
  ],
}

export function calismaSaatleriEtkisi(c: Cevaplar, e: Etki) {
  if (cevaplandi(c, 'calisma_gunleri')) {
    const secim = liste(c, 'calisma_gunleri').flatMap((v) => ESKI_GUNLER[v] ?? [v])
    const gunler = [...new Set(secim)].filter((v) => /^[1-7]$/.test(v)).sort()
    if (gunler.length > 0) ayar(e, 'scheduling', 'open_days', gunler.join(','))
  }
  const aralik = /^(\d{2})-(\d{2})$/.exec(tek(c, 'calisma_saatleri') ?? '')
  if (aralik) {
    ayar(e, 'scheduling', 'day_start', `${aralik[1]}:00`)
    ayar(e, 'scheduling', 'day_end', `${aralik[2]}:00`)
  }
  const sure = Number(tek(c, 'ders_suresi'))
  if (Number.isInteger(sure) && sure > 0) ayar(e, 'scheduling', 'lesson_minutes', sure)
}
