import type { TenantContext } from '@/lib/auth/types'

/**
 * Özellik katmanı: modül → özellik → ayar.
 *
 * Bir modülün içinde kurumun açıp kapatabildiği alt yetenekler. Katalog
 * (ad, açıklama, varsayılan, bağımlılık, plan) veritabanındaki
 * `module_features` tablosunda; burası yalnızca kodun başvurduğu anahtarları
 * tipli tutar ki yazım hatası derlemede yakalansın.
 *
 * Hangi özelliğin etkin olduğunu veritabanı çözer (modül açık mı, plan
 * kapsıyor mu, bağımlılıklar açık mı) ve `context.features` olarak taşır.
 *
 * Yeni özellik eklemek:
 *   1. Migration'da module_features'a bir satır.
 *   2. Buraya anahtarı ekle.
 *   3. İlgili ekranda/aksiyonda hasFeature() ile koşulla.
 */
export const FEATURES = [
  'students.guardians',
  'students.guardian_details',
  'students.identity',
  'students.student_no',
  'students.school_info',
  'students.address',
  'students.source',

  'academics.subjects',
  'academics.classrooms',
  'academics.teacher_assignment',
  'academics.capacity',
  'academics.group_dates',
  'academics.course_fee',
  'academics.private_lessons',
  'academics.room_equipment',
  'academics.enrollment_freeze',

  'scheduling.attendance',
  'scheduling.attendance_extended',
  'scheduling.cancellation',
  'scheduling.makeup',
  'scheduling.lesson_notes',
  'scheduling.rolling_generation',

  'finance.installments',
  'finance.discounts',
  'finance.payment_details',
  'finance.overdue_tracking',

  'hr.identity',
  'hr.employment',
  'hr.availability',

  'crm.assignment',
  'crm.follow_up',
  'crm.conversion',
  'crm.trial_lesson',

  'homework.subject_link',
  'homework.overdue_badge',

  'performance.penalty',
  'performance.ranking',

  'mock_exams.penalty',
  'mock_exams.ranking',

  'transport.driver_info',
  'transport.pickup_details',

  'library.catalog_details',
  'library.loan_limit',

  'guidance.counselor',

  'payroll.rate_types',
  'payroll.rate_rules',
  'payroll.session_details',

  'lesson_packages.expiry',
  'lesson_packages.manual_adjustment',
  'lesson_packages.pay_per_lesson',

  'communication.announcements',
  'communication.auto_notifications',
  'communication.sms',
  'communication.email',
  'communication.whatsapp',

  'music_progress.levels',
  'music_progress.repertoire',
  'music_progress.exams',

  'events.performers',

  'instrument_rental.deposit',
  'instrument_rental.billing',
] as const

export type FeatureCode = (typeof FEATURES)[number]

/** Özellik etkin mi? Modülü kapalıysa özellik de kapalı sayılır. */
export function hasFeature(context: TenantContext, feature: FeatureCode): boolean {
  return context.features.includes(feature)
}

/**
 * Yazılacak satırdan kapalı özelliklere ait kolonları çıkarır.
 *
 * Kapalı özelliğin alanı formda yoktur; güncellemede o kolonu null yazmak
 * mevcut veriyi silerdi. Özellik kapanınca veri gizlenir, silinmez — bu
 * yüzden insert ve update satırları her zaman buradan geçer.
 */
export function ozellikKolonlari<T extends Record<string, unknown>, K extends keyof T>(
  context: TenantContext,
  row: T,
  map: Partial<Record<FeatureCode, ReadonlyArray<K>>>,
): Omit<T, K> & Partial<Pick<T, K>> {
  const out: Partial<T> = { ...row }
  for (const [feature, columns] of Object.entries(map) as [FeatureCode, ReadonlyArray<K>][]) {
    if (!hasFeature(context, feature)) {
      for (const column of columns) delete out[column]
    }
  }
  return out as Omit<T, K> & Partial<Pick<T, K>>
}
