/** Platform yönetimi ekranlarında ortak etiketler. */

export const KATEGORI_ETIKETLERI: Record<string, string> = {
  core: 'Çekirdek',
  academic: 'Eğitim',
  operations: 'Operasyon',
  engagement: 'İletişim ve katılım',
  growth: 'Büyüme',
  insight: 'Analiz',
  system: 'Sistem',
}

export const KATEGORI_SIRASI = ['core', 'academic', 'operations', 'engagement', 'growth', 'insight', 'system']

export function kategoriEtiketi(code: string): string {
  return KATEGORI_ETIKETLERI[code] ?? code
}

/** Sektör terminolojisinde düzenlenebilen terimler (veritabanı da yalnız bunları kabul eder). */
export const TERIMLER: { key: string; label: string; ornek: string }[] = [
  { key: 'student', label: 'Öğrenci', ornek: 'Kursiyer' },
  { key: 'class_group', label: 'Sınıf/grup', ornek: 'Grup' },
  { key: 'session', label: 'Ders (oturum)', ornek: 'Antrenman' },
  { key: 'course', label: 'Program', ornek: 'Enstrüman Programı' },
  { key: 'classroom', label: 'Derslik', ornek: 'Oda/Stüdyo' },
  { key: 'subject', label: 'Branş', ornek: 'Enstrüman' },
]
