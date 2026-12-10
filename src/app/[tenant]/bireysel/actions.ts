'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { hasPermission, requireModuleContext } from '@/lib/auth/tenant-context'
import { hasFeature } from '@/lib/modules/features'
import { addDaysToKey, istanbulDateKey } from '@/lib/schedule'
import { createClient } from '@/lib/supabase/server'

export type BireyselSonuc = { error?: string; success?: boolean; id?: string }
export type SlotCakisma = { on_date: string; kind: string; detail: string }

type DbError = { code?: string; message?: string } | null
function dbHata(error: DbError, fallback: string): string {
  if (!error) return fallback
  if (error.code === '42501' || error.code === 'PGRST301') return 'Bu işlem için yetkiniz yok.'
  if (error.code === '23P01') return 'Öğretmen ya da oda bu saatte başka bir derste.'
  if ((error.code === '22023' || error.code === 'P0001') && error.message) return error.message
  console.error(fallback, error)
  return fallback
}

async function baglam(tenantSlug: string) {
  const context = await requireModuleContext(tenantSlug, 'academics')
  if (!hasFeature(context, 'academics.private_lessons')) return null
  if (!hasPermission(context, 'academics.enrollment.manage') || !hasPermission(context, 'scheduling.session.manage')) return null
  return context
}

function yenile(tenantSlug: string, grupId?: string) {
  revalidatePath(`/${tenantSlug}/bireysel`)
  if (grupId) revalidatePath(`/${tenantSlug}/bireysel/${grupId}`)
  revalidatePath(`/${tenantSlug}/takvim`, 'layout')
  revalidatePath(`/${tenantSlug}/cizelge`)
}

const uuidOrNull = z.preprocess((v) => (v === '' || v === undefined ? null : v), z.uuid().nullable())
const time = z.string().regex(/^\d{2}:\d{2}$/, 'Saat gerekli.')

const slotSchema = z
  .object({
    dayOfWeek: z.coerce.number().int().min(1).max(7),
    startTime: time,
    endTime: time,
    teacherId: z.uuid({ message: 'Öğretmen seçin.' }),
    classroomId: uuidOrNull,
  })
  .refine((d) => d.endTime > d.startTime, { message: 'Bitiş saati başlangıçtan sonra olmalı.', path: ['endTime'] })

const kayitSchema = z.object({
  studentId: z.uuid({ message: 'Öğrenci seçin.' }),
  subjectId: z.uuid({ message: 'Bölüm/branş seçin.' }),
  startDate: z.iso.date({ message: 'Başlangıç tarihi gerekli.' }),
  endDate: z.preprocess((v) => (v === '' ? null : v), z.iso.date().nullable()),
  lessonFee: z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? null : typeof v === 'string' ? Number(v.replace(',', '.')) : v),
    z.number().min(0, 'Ücret 0 veya üzeri olmalı.').nullable(),
  ),
  name: z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? null : v), z.string().trim().max(120).nullable()),
})

export type BireyselForm = z.input<typeof slotSchema> & z.input<typeof kayitSchema>

/** Haftalık saat için önümüzdeki haftalarda çakışma önizlemesi. */
export async function slotCakismaKontrol(
  tenantSlug: string,
  input: { dayOfWeek: number; startTime: string; endTime: string; teacherId: string; classroomId: string; studentId: string; from: string; weeks?: number },
): Promise<{ error?: string; conflicts?: SlotCakisma[] }> {
  const context = await requireModuleContext(tenantSlug, 'scheduling')
  const s = slotSchema.safeParse(input)
  if (!s.success) return { error: s.error.issues[0]?.message ?? 'Formu kontrol edin.' }
  const from = z.iso.date().safeParse(input.from)
  if (!from.success) return { error: 'Başlangıç tarihi gerekli.' }

  const to = addDaysToKey(from.data, 7 * Math.min(Math.max(input.weeks ?? 8, 1), 26))

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('check_slot_conflicts', {
    p_tenant_id: context.tenant.id,
    p_day_of_week: s.data.dayOfWeek,
    p_start_time: s.data.startTime,
    p_end_time: s.data.endTime,
    p_from: from.data,
    p_to: to,
    p_teacher_id: s.data.teacherId,
    p_classroom_id: s.data.classroomId ?? undefined,
    p_student_ids: input.studentId ? [input.studentId] : undefined,
  })
  if (error) return { error: dbHata(error, 'Çakışma kontrolü yapılamadı.') }
  const availability = hasFeature(context, 'hr.availability')
  return { conflicts: (data ?? []).filter((c) => availability || c.kind !== 'availability') }
}

/** Bireysel ders kaydı: grup + kayıt + haftalık kural + dersler tek işlemde. */
export async function bireyselOlustur(tenantSlug: string, input: BireyselForm): Promise<BireyselSonuc> {
  const context = await baglam(tenantSlug)
  if (!context) return { error: 'Bu işlem için yetkiniz yok.' }
  const s = slotSchema.safeParse(input)
  if (!s.success) return { error: s.error.issues[0]?.message ?? 'Formu kontrol edin.' }
  const k = kayitSchema.safeParse(input)
  if (!k.success) return { error: k.error.issues[0]?.message ?? 'Formu kontrol edin.' }
  if (k.data.endDate && k.data.endDate < k.data.startDate) return { error: 'Bitiş tarihi başlangıçtan önce olamaz.' }

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('create_private_lesson', {
    p_student_id: k.data.studentId,
    p_subject_id: k.data.subjectId,
    p_teacher_id: s.data.teacherId,
    p_day_of_week: s.data.dayOfWeek,
    p_start_time: s.data.startTime,
    p_end_time: s.data.endTime,
    p_start_date: k.data.startDate,
    p_end_date: k.data.endDate ?? undefined,
    p_classroom_id: hasFeature(context, 'academics.classrooms') ? (s.data.classroomId ?? undefined) : undefined,
    p_lesson_fee: k.data.lessonFee ?? undefined,
    p_name: k.data.name ?? undefined,
  })
  if (error || !data) return { error: dbHata(error, 'Bireysel ders oluşturulamadı.') }
  yenile(tenantSlug, data)
  revalidatePath(`/${tenantSlug}/ogrenciler/${k.data.studentId}`)
  return { success: true, id: data }
}

/** Haftalık saati bir tarihten itibaren değiştirir (eski kuralın gelecekteki dersleri kalkar). */
export async function saatDegistir(
  tenantSlug: string,
  grupId: string,
  seriesId: string,
  input: { from: string; dayOfWeek: number; startTime: string; endTime: string; teacherId: string; classroomId: string },
): Promise<BireyselSonuc & { conflicts?: number }> {
  const context = await baglam(tenantSlug)
  if (!context) return { error: 'Bu işlem için yetkiniz yok.' }
  const s = slotSchema.safeParse(input)
  if (!s.success) return { error: s.error.issues[0]?.message ?? 'Formu kontrol edin.' }
  const from = z.iso.date().safeParse(input.from)
  if (!from.success) return { error: 'Geçerlilik tarihi gerekli.' }

  const supabase = await createClient()
  const { data: series } = await supabase.from('session_series').select('id')
    .eq('id', seriesId).eq('class_group_id', grupId).eq('tenant_id', context.tenant.id).maybeSingle()
  if (!series) return { error: 'Ders kuralı bulunamadı.' }

  const { data, error } = await supabase.rpc('replace_session_series', {
    p_series_id: seriesId,
    p_from: from.data,
    p_day_of_week: s.data.dayOfWeek,
    p_start_time: s.data.startTime,
    p_end_time: s.data.endTime,
    p_teacher_id: s.data.teacherId,
    p_classroom_id: hasFeature(context, 'academics.classrooms') ? (s.data.classroomId ?? undefined) : undefined,
  })
  if (error) return { error: dbHata(error, 'Saat değiştirilemedi.') }
  // Grubun varsayılan öğretmen/odası da güncellensin (ek dersler bunları kullanır).
  await supabase.from('class_groups')
    .update({ primary_teacher_id: s.data.teacherId, ...(hasFeature(context, 'academics.classrooms') ? { classroom_id: s.data.classroomId } : {}) })
    .eq('id', grupId).eq('tenant_id', context.tenant.id)
  yenile(tenantSlug, grupId)
  return { success: true, conflicts: data?.[0]?.conflicts ?? 0 }
}

/** Kaydı sonlandırır: gelecekteki planlı dersler kalkar, bireysel ders tamamlanır. */
export async function kayitBitir(tenantSlug: string, grupId: string, enrollmentId: string, leftAt: string, reason: string): Promise<BireyselSonuc> {
  const context = await baglam(tenantSlug)
  if (!context) return { error: 'Bu işlem için yetkiniz yok.' }
  const d = z.iso.date().safeParse(leftAt)
  if (!d.success) return { error: 'Son ders tarihi gerekli.' }
  const supabase = await createClient()
  const { data: e } = await supabase.from('enrollments').select('id')
    .eq('id', enrollmentId).eq('class_group_id', grupId).eq('tenant_id', context.tenant.id).maybeSingle()
  if (!e) return { error: 'Kayıt bulunamadı.' }
  const { error } = await supabase.rpc('end_enrollment', {
    p_enrollment_id: enrollmentId, p_left_at: d.data, p_reason: reason.trim().slice(0, 300) || undefined,
  })
  if (error) return { error: dbHata(error, 'Kayıt sonlandırılamadı.') }
  yenile(tenantSlug, grupId)
  return { success: true }
}

export async function kayitDondur(tenantSlug: string, grupId: string, enrollmentId: string, from: string, until: string): Promise<BireyselSonuc & { deleted?: number }> {
  const context = await baglam(tenantSlug)
  if (!context) return { error: 'Bu işlem için yetkiniz yok.' }
  if (!hasFeature(context, 'academics.enrollment_freeze')) return { error: 'Kayıt dondurma bu kurumda kapalı.' }
  const a = z.iso.date().safeParse(from)
  const b = z.iso.date().safeParse(until)
  if (!a.success || !b.success) return { error: 'Tarih aralığı gerekli.' }
  const supabase = await createClient()
  const { data: e } = await supabase.from('enrollments').select('id')
    .eq('id', enrollmentId).eq('class_group_id', grupId).eq('tenant_id', context.tenant.id).maybeSingle()
  if (!e) return { error: 'Kayıt bulunamadı.' }
  const { data, error } = await supabase.rpc('freeze_enrollment', { p_enrollment_id: enrollmentId, p_from: a.data, p_until: b.data })
  if (error) return { error: dbHata(error, 'Kayıt dondurulamadı.') }
  yenile(tenantSlug, grupId)
  return { success: true, deleted: data ?? 0 }
}

export async function dondurmaKaldir(tenantSlug: string, grupId: string, enrollmentId: string): Promise<BireyselSonuc> {
  const context = await baglam(tenantSlug)
  if (!context) return { error: 'Bu işlem için yetkiniz yok.' }
  const supabase = await createClient()
  const { data: e } = await supabase.from('enrollments').select('id')
    .eq('id', enrollmentId).eq('class_group_id', grupId).eq('tenant_id', context.tenant.id).maybeSingle()
  if (!e) return { error: 'Kayıt bulunamadı.' }
  const { error } = await supabase.rpc('unfreeze_enrollment', { p_enrollment_id: enrollmentId })
  if (error) return { error: dbHata(error, 'Dondurma kaldırılamadı.') }
  yenile(tenantSlug, grupId)
  return { success: true }
}

/** Ders başı ücret ve ad. */
export async function bireyselGuncelle(tenantSlug: string, grupId: string, name: string, lessonFee: string): Promise<BireyselSonuc> {
  const context = await requireModuleContext(tenantSlug, 'academics')
  if (!hasPermission(context, 'academics.class_group.manage')) return { error: 'Bu işlem için yetkiniz yok.' }
  const n = name.trim()
  if (n.length < 2 || n.length > 120) return { error: 'Ad 2–120 karakter olmalı.' }
  const fee = lessonFee.trim() === '' ? null : Number(lessonFee.replace(',', '.'))
  if (fee !== null && (!Number.isFinite(fee) || fee < 0)) return { error: 'Ücret geçersiz.' }
  const supabase = await createClient()
  const { error } = await supabase.from('class_groups').update({ name: n, lesson_fee: fee })
    .eq('id', grupId).eq('tenant_id', context.tenant.id).eq('group_type', 'private')
  if (error) return { error: dbHata(error, 'Kaydedilemedi.') }
  yenile(tenantSlug, grupId)
  return { success: true }
}

/** Kurala göre ileriye ders üretir (otomatik üretim kapalıysa ya da hemen gerekiyorsa). */
export async function ileriUret(tenantSlug: string, grupId: string, weeks: number): Promise<BireyselSonuc & { created?: number }> {
  const context = await baglam(tenantSlug)
  if (!context) return { error: 'Bu işlem için yetkiniz yok.' }
  const w = Math.min(Math.max(Math.round(weeks), 1), 52)
  const today = istanbulDateKey(new Date())
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('generate_sessions_for_group', {
    p_class_group_id: grupId,
    p_from: today,
    p_to: addDaysToKey(today, w * 7),
  })
  if (error) return { error: dbHata(error, 'Dersler üretilemedi.') }
  yenile(tenantSlug, grupId)
  return { success: true, created: data?.[0]?.created ?? 0 }
}
