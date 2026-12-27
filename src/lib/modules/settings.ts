import type { TenantContext } from '@/lib/auth/types'
import type { FeatureCode } from '@/lib/modules/features'

/**
 * Modül kişiselleştirme çerçevesi.
 *
 * Her modülün kurum bazında açılıp kapatılabilen özellikleri ve
 * değiştirilebilen ayarları burada deklaratif olarak tanımlanır. Değerler
 * `tenant_modules.settings` (jsonb) içinde saklanır ve get_tenant_context ile
 * `context.modules[].settings` olarak taşınır. UI bu tanımlardan üretilir,
 * ekranlar/aksiyonlar `moduleSetting()` ile değeri okuyup davranışı ayarlar.
 *
 * Yeni ayar eklemek = buraya bir satır + ilgili ekranda moduleSetting() okuması.
 *
 * Bir ekran parçasını göster/gizle türü seçimler ayar değil özelliktir
 * (src/lib/modules/features.ts). Ayar, açık bir özelliğin nasıl davranacağını
 * belirler; bağlı olduğu özellik `feature` ile belirtilir ve o özellik
 * kapalıyken ayar gösterilmez.
 */

/** days: haftanın günleri, "1,2,3" biçiminde (1 = Pazartesi). */
export type SettingType = 'boolean' | 'select' | 'number' | 'text' | 'days'

export type SettingDef = {
  key: string
  type: SettingType
  label: string
  description?: string
  default: boolean | string | number
  /** select için seçenekler */
  options?: { value: string; label: string }[]
  /** number için sınırlar */
  min?: number
  max?: number
  /** Bu ayar yalnızca bu özellik açıkken anlamlı. */
  feature?: FeatureCode
}

export const MODULE_SETTINGS: Record<string, SettingDef[]> = {
  students: [
    { key: 'require_national_id', type: 'boolean', default: false, feature: 'students.identity',
      label: 'T.C. Kimlik No zorunlu', description: 'Öğrenci kaydında kimlik numarası boş bırakılamaz.' },
    { key: 'default_student_status', type: 'select', default: 'active',
      label: 'Varsayılan öğrenci durumu', description: 'Yeni kayıtta seçili gelecek durum.',
      options: [
        { value: 'active', label: 'Aktif' },
        { value: 'passive', label: 'Pasif' },
      ] },
  ],
  hr: [
    { key: 'require_national_id', type: 'boolean', default: false, feature: 'hr.identity',
      label: 'T.C. Kimlik No zorunlu', description: 'Personel kaydında kimlik numarası boş bırakılamaz.' },
  ],
  academics: [
    { key: 'default_group_capacity', type: 'number', default: 20, min: 1, max: 500, feature: 'academics.capacity',
      label: 'Varsayılan kontenjan', description: 'Yeni sınıf/grup oluştururken öntanımlı kontenjan.' },
  ],
  crm: [
    { key: 'require_phone', type: 'boolean', default: false,
      label: 'Telefon zorunlu', description: 'Aday kaydında telefon boş bırakılamaz.' },
    { key: 'default_next_action_days', type: 'number', default: 3, min: 0, max: 90, feature: 'crm.follow_up',
      label: 'Sonraki aksiyon (gün)', description: 'Yeni adayda sonraki aksiyon tarihi öntanımı (bugünden itibaren).' },
  ],
  homework: [
    { key: 'default_due_days', type: 'number', default: 7, min: 0, max: 180,
      label: 'Varsayılan teslim süresi (gün)', description: 'Yeni ödevde teslim tarihi öntanımı.' },
  ],
  mock_exams: [
    { key: 'default_exam_type', type: 'select', default: 'tyt',
      label: 'Varsayılan sınav türü',
      options: [
        { value: 'tyt', label: 'TYT' },
        { value: 'ayt', label: 'AYT' },
        { value: 'ydt', label: 'YDT' },
        { value: 'lgs', label: 'LGS' },
        { value: 'practice', label: 'Genel Deneme' },
      ] },
    { key: 'default_penalty', type: 'number', default: 4, min: 1, max: 100, feature: 'mock_exams.penalty',
      label: 'Varsayılan yanlış cezası', description: 'Yeni denemede net hesabında yanlış bölme katsayısı.' },
  ],
  transport: [
    { key: 'default_direction', type: 'select', default: 'both',
      label: 'Varsayılan yön',
      options: [
        { value: 'both', label: 'Alış + Bırakış' },
        { value: 'pickup', label: 'Alış' },
        { value: 'dropoff', label: 'Bırakış' },
      ] },
  ],
  library: [
    { key: 'default_loan_days', type: 'number', default: 14, min: 1, max: 365,
      label: 'Varsayılan ödünç süresi (gün)', description: 'Ödünç verirken son teslim tarihi öntanımı.' },
    { key: 'max_active_loans', type: 'number', default: 3, min: 1, max: 50, feature: 'library.loan_limit',
      label: 'Öğrenci başına aktif ödünç', description: 'Bir öğrenci aynı anda en fazla kaç kitap alabilir.' },
  ],
  guidance: [
    { key: 'default_session_type', type: 'select', default: 'student',
      label: 'Varsayılan görüşme türü',
      options: [
        { value: 'student', label: 'Öğrenci görüşmesi' },
        { value: 'parent', label: 'Veli görüşmesi' },
        { value: 'survey', label: 'Anket' },
        { value: 'observation', label: 'Gözlem' },
      ] },
  ],
  payroll: [
    { key: 'default_rate_type', type: 'select', default: 'per_session', feature: 'payroll.rate_types',
      label: 'Varsayılan ücret türü',
      options: [
        { value: 'per_session', label: 'Ders başı' },
        { value: 'monthly', label: 'Aylık maaş' },
      ] },
    { key: 'count_scheduled', type: 'boolean', default: false,
      label: 'Planlanan dersleri de say', description: 'Hak edişte yalnız tamamlanan değil, planlanan dersler de dahil edilsin.' },
    { key: 'pay_on_no_show', type: 'boolean', default: true,
      label: 'Öğrenci gelmediğinde öde', description: 'Öğrencinin haber vermeden gelmediği ders öğretmenin hak edişine sayılsın.' },
    { key: 'pay_on_late_cancel', type: 'boolean', default: true,
      label: 'Geç iptalde öde', description: 'Öğrencinin geç iptal ettiği ders öğretmenin hak edişine sayılsın.' },
  ],
  // Varsayılanlar veritabanındaki coalesce değerleriyle aynı tutulmalı
  // (private.module_setting çağrıları).
  scheduling: [
    { key: 'day_start', type: 'select', default: '09:00',
      label: 'Derslerin başladığı saat', description: 'Haftalık çizelgenin ilk satırı.',
      options: ['07:00', '08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00'].map((v) => ({ value: v, label: v })) },
    { key: 'day_end', type: 'select', default: '21:00',
      label: 'Son dersin bittiği saat', description: 'Haftalık çizelgenin son satırı bu saatten önce biter.',
      options: ['17:00', '18:00', '19:00', '20:00', '21:00', '22:00', '23:00'].map((v) => ({ value: v, label: v })) },
    { key: 'open_days', type: 'days', default: '1,2,3,4,5,6',
      label: 'Kurumun açık olduğu günler',
      description: 'Kapalı günler herkes için izinli sayılır; çizelgede gri görünür ve o günlere ders eklenmez.' },
    { key: 'lesson_minutes', type: 'number', default: 45, min: 15, max: 180,
      label: 'Bir dersin süresi (dakika)',
      description: 'Çizelgeden ders eklerken önerilen süre. Dersler saat başında başlar; kalan süre aradır.' },
    { key: 'rolling_weeks', type: 'number', default: 8, min: 1, max: 52, feature: 'scheduling.rolling_generation',
      label: 'Kaç hafta ileriye ders üretilsin',
      description: 'Bitiş tarihi olmayan haftalık dersler her gece bu kadar hafta ilerisine kadar üretilir.' },
    { key: 'late_cancel_hours', type: 'number', default: 24, min: 0, max: 168, feature: 'scheduling.cancellation',
      label: 'Geç iptal sınırı (saat)',
      description: 'Öğrenci dersten bu kadar saatten az kala iptal ederse geç iptal sayılır.' },
    { key: 'makeup_valid_days', type: 'number', default: 30, min: 1, max: 365, feature: 'scheduling.makeup',
      label: 'Telafi süresi (gün)', description: 'İptal edilen dersin telafisi için önerilen son tarih.' },
    { key: 'makeup_on_student_cancel', type: 'boolean', default: true, feature: 'scheduling.makeup',
      label: 'Öğrenci iptalinde telafi hakkı',
      description: 'Öğrenci zamanında iptal ederse telafi hakkı doğar. Geç iptalde doğmaz.' },
  ],
  lesson_packages: [
    { key: 'no_show_consumes', type: 'boolean', default: true,
      label: 'Gelmediğinde hak düşsün', description: 'Haber vermeden gelmeyen öğrencinin paketinden ders düşülür.' },
    { key: 'late_cancel_consumes', type: 'boolean', default: true,
      label: 'Geç iptalde hak düşsün', description: 'Geç iptal edilen ders paketten düşülür.' },
    { key: 'low_balance_threshold', type: 'number', default: 1, min: 0, max: 20,
      label: 'Az hak uyarısı', description: 'Kalan hak bu sayıya inince uyarı (ve iletişim açıksa veliye mesaj).' },
    { key: 'default_validity_days', type: 'number', default: 60, min: 0, max: 3650, feature: 'lesson_packages.expiry',
      label: 'Varsayılan geçerlilik (gün)', description: '0: süresiz.' },
    // Okuyan: private.lesson_fee (veritabanı). Derse özel ücret girilmişse o geçerli.
    { key: 'default_lesson_fee', type: 'number', default: 0, min: 0, max: 1_000_000, feature: 'lesson_packages.pay_per_lesson',
      label: 'Standart ders ücreti (₺)', description: 'Ücreti ayrıca girilmemiş her ders bu tutarla hesaba yazılır. 0: standart ücret yok.' },
  ],
  communication: [
    { key: 'recipient', type: 'select', default: 'guardian',
      label: 'Bildirim alıcısı',
      options: [
        { value: 'guardian', label: 'Veli (yoksa öğrenci)' },
        { value: 'student', label: 'Öğrenci' },
        { value: 'both', label: 'Veli ve öğrenci' },
      ] },
    { key: 'reminder_hours_before', type: 'number', default: 24, min: 0, max: 168, feature: 'communication.auto_notifications',
      label: 'Ders hatırlatma (saat önce)', description: '0: hatırlatma gönderilmez.' },
    { key: 'overdue_reminder_days', type: 'number', default: 3, min: 0, max: 60, feature: 'communication.auto_notifications',
      label: 'Gecikmiş taksit hatırlatma (gün sonra)', description: '0: hatırlatma gönderilmez.' },
  ],
}

/** "1,3,5" ya da [1,3,5] → sıralı, tekrarsız ISO gün listesi (1 = Pazartesi). */
export function gunleriAyikla(v: unknown): number[] {
  const parcalar = Array.isArray(v) ? v : typeof v === 'string' ? v.split(',') : []
  const sayilar = parcalar.map((x) => Number(x)).filter((n) => Number.isInteger(n) && n >= 1 && n <= 7)
  return [...new Set(sayilar)].sort((a, b) => a - b)
}

/** Bir modülün ayar tanımları (yoksa boş dizi). */
export function getModuleSettingDefs(code: string): SettingDef[] {
  return MODULE_SETTINGS[code] ?? []
}

/** Modülün özelleştirilebilir ayarı var mı? */
export function hasModuleSettings(code: string): boolean {
  return (MODULE_SETTINGS[code]?.length ?? 0) > 0
}

/** Kiracının bir modül için sakladığı ham ayarlar (context'ten). */
function storedSettings(context: TenantContext, code: string): Record<string, unknown> {
  return (context.modules.find((m) => m.code === code)?.settings as Record<string, unknown>) ?? {}
}

/**
 * Tek bir ayarın değeri: kiracı değeri varsa o, yoksa tanımdaki varsayılan.
 * Tip, çağıran tarafça belirtilir (boolean/number/string).
 */
export function moduleSetting<T = unknown>(context: TenantContext, code: string, key: string): T {
  const def = getModuleSettingDefs(code).find((d) => d.key === key)
  const stored = storedSettings(context, code)[key]
  const val = stored !== undefined && stored !== null ? stored : def?.default
  return val as T
}

/** Modülün tüm ayarları: varsayılanlar üzerine kiracı değerleri uygulanmış. */
export function resolveModuleSettings(context: TenantContext, code: string): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  const stored = storedSettings(context, code)
  for (const def of getModuleSettingDefs(code)) {
    const v = stored[def.key]
    out[def.key] = v !== undefined && v !== null ? v : def.default
  }
  return out
}

/** Kaydetmeden önce ham form değerlerini tanımlara göre doğrula/normalize et. */
export function normalizeSettings(code: string, input: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const def of getModuleSettingDefs(code)) {
    const raw = input[def.key]
    if (raw === undefined) continue
    if (def.type === 'boolean') {
      out[def.key] = raw === true || raw === 'true' || raw === 'on' || raw === 1
    } else if (def.type === 'number') {
      let n = Number(raw)
      if (!Number.isFinite(n)) n = Number(def.default)
      if (def.min !== undefined) n = Math.max(def.min, n)
      if (def.max !== undefined) n = Math.min(def.max, n)
      out[def.key] = n
    } else if (def.type === 'days') {
      const gunler = gunleriAyikla(raw)
      out[def.key] = gunler.length ? gunler.join(',') : String(def.default)
    } else if (def.type === 'select') {
      const allowed = (def.options ?? []).map((o) => o.value)
      out[def.key] = allowed.includes(String(raw)) ? String(raw) : String(def.default)
    } else {
      out[def.key] = String(raw).slice(0, 500)
    }
  }
  return out
}
