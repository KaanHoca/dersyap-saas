'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'

import { requireModuleContext } from '@/lib/auth/tenant-context'
import type { TenantContext } from '@/lib/auth/types'
import { hasFeature, ozellikKolonlari } from '@/lib/modules/features'
import { createClient } from '@/lib/supabase/server'
import { istanbulDateKey } from '@/lib/schedule'

export type GrupFormState = {
  error?: string
  fieldErrors?: Record<string, string>
  success?: boolean
  /** Ekleme başarısında yeni grubun kimliği; dialog detay sayfasına yönlendirir. */
  createdId?: string
}

const bosNull = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? null : v)
const sayiNull = (v: unknown) => {
  if (typeof v !== 'string' || v.trim() === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : v
}

const schema = z
  .object({
    name: z.string().trim().min(2, 'Grup adı en az 2 karakter olmalı.').max(120),
    code: z.preprocess(bosNull, z.string().trim().max(20).nullable()),
    courseId: z.uuid({ message: 'Program seçin.' }),
    teacherId: z.preprocess(bosNull, z.uuid().nullable()),
    classroomId: z.preprocess(bosNull, z.uuid().nullable()),
    branchId: z.preprocess(bosNull, z.uuid().nullable()),
    startDate: z.preprocess(bosNull, z.iso.date().nullable()),
    endDate: z.preprocess(bosNull, z.iso.date().nullable()),
    capacity: z.preprocess(sayiNull, z.number().int().min(1).max(1000).nullable()),
    status: z.enum(['planned', 'active', 'completed', 'cancelled']),
    notes: z.preprocess(bosNull, z.string().trim().max(1000).nullable()),
  })
  .refine((d) => !d.endDate || !d.startDate || d.endDate >= d.startDate, {
    message: 'Bitiş tarihi başlangıçtan önce olamaz.',
    path: ['endDate'],
  })

function parse(fd: FormData) {
  return schema.safeParse({
    name: fd.get('name'),
    code: fd.get('code'),
    courseId: fd.get('courseId'),
    teacherId: fd.get('teacherId'),
    classroomId: fd.get('classroomId'),
    branchId: fd.get('branchId'),
    startDate: fd.get('startDate'),
    endDate: fd.get('endDate'),
    capacity: fd.get('capacity'),
    status: fd.get('status') ?? 'planned',
    notes: fd.get('notes'),
  })
}

function fieldErrors(e: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {}
  for (const i of e.issues) {
    const f = i.path[0]
    if (typeof f === 'string' && !out[f]) out[f] = i.message
  }
  return out
}

function dbErr(code: string | undefined, msg: string): string {
  if (code === '23505' && msg.includes('class_groups_code_unique')) {
    return 'Bu kod başka bir grupta kullanılıyor.'
  }
  if (code === '42501' || code === 'PGRST301') return 'Bu işlem için yetkiniz yok.'
  if (code === '23503') return 'Seçilen program, öğretmen veya derslik bulunamadı.'
  return 'İşlem tamamlanamadı. Lütfen tekrar deneyin.'
}

/** Kapalı özelliklerin kolonları yazılmaz; gizli veri korunur. */
function toRow(context: TenantContext, d: z.infer<typeof schema>) {
  return ozellikKolonlari(context, {
    course_id: d.courseId,
    name: d.name,
    code: d.code,
    primary_teacher_id: d.teacherId,
    classroom_id: d.classroomId,
    branch_id: d.branchId,
    start_date: d.startDate,
    end_date: d.endDate,
    capacity: d.capacity,
    status: d.status,
    notes: d.notes,
  }, {
    'academics.teacher_assignment': ['primary_teacher_id'],
    'academics.classrooms': ['classroom_id'],
    'academics.group_dates': ['start_date', 'end_date'],
    'academics.capacity': ['capacity'],
  })
}

export async function grupEkle(
  tenantSlug: string,
  _p: GrupFormState,
  fd: FormData,
): Promise<GrupFormState> {
  const parsed = parse(fd)
  if (!parsed.success) return { error: 'Formu kontrol edin.', fieldErrors: fieldErrors(parsed.error) }

  const context = await requireModuleContext(tenantSlug, 'academics')
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('class_groups')
    .insert({ tenant_id: context.tenant.id, ...toRow(context, parsed.data) })
    .select('id')
    .single()

  if (error || !data) return { error: dbErr(error?.code, error?.message ?? '') }

  revalidatePath(`/${tenantSlug}/gruplar`)
  return { success: true, createdId: data.id }
}

export async function grupGuncelle(
  tenantSlug: string,
  grupId: string,
  _p: GrupFormState,
  fd: FormData,
): Promise<GrupFormState> {
  const parsed = parse(fd)
  if (!parsed.success) return { error: 'Formu kontrol edin.', fieldErrors: fieldErrors(parsed.error) }

  const context = await requireModuleContext(tenantSlug, 'academics')
  const supabase = await createClient()
  const { error } = await supabase
    .from('class_groups')
    .update(toRow(context, parsed.data))
    .eq('id', grupId)
    .eq('tenant_id', context.tenant.id)
  if (error) return { error: dbErr(error.code, error.message) }

  revalidatePath(`/${tenantSlug}/gruplar`)
  revalidatePath(`/${tenantSlug}/gruplar/${grupId}`)
  return { success: true }
}

/** Grubu arşivler (soft delete). Kayıtlı öğrenciler ve geçmiş korunur. */
export async function grupArsivle(tenantSlug: string, grupId: string) {
  const context = await requireModuleContext(tenantSlug, 'academics')
  const supabase = await createClient()
  const { error } = await supabase
    .from('class_groups')
    .update({ deleted_at: new Date().toISOString(), status: 'cancelled' })
    .eq('id', grupId)
    .eq('tenant_id', context.tenant.id)
  if (error) return { error: dbErr(error.code, error.message) }

  revalidatePath(`/${tenantSlug}/gruplar`)
  redirect(`/${tenantSlug}/gruplar`)
}

// --- Öğrenci kaydı (enrollment) ----------------------------------------------

export async function ogrenciKaydet(
  tenantSlug: string,
  grupId: string,
  studentId: string,
): Promise<{ error?: string; success?: boolean }> {
  const context = await requireModuleContext(tenantSlug, 'academics')
  const supabase = await createClient()

  // Kapasite kontrolü: doluysa uyar. DB'de sabit kısıt değil, iş kuralı;
  // kontenjan özelliği kapalı kurumda uygulanmaz.
  const { data: group } = await supabase
    .from('class_groups')
    .select('capacity')
    .eq('id', grupId)
    .eq('tenant_id', context.tenant.id)
    .single()

  if (hasFeature(context, 'academics.capacity') && group?.capacity != null) {
    const { count } = await supabase
      .from('enrollments')
      .select('id', { count: 'exact', head: true })
      .eq('class_group_id', grupId)
      .eq('status', 'active')
    if ((count ?? 0) >= group.capacity) {
      return { error: `Grup kapasitesi dolu (${group.capacity}). Kapasiteyi artırın veya başka gruba ekleyin.` }
    }
  }

  const { error } = await supabase.from('enrollments').insert({
    tenant_id: context.tenant.id,
    class_group_id: grupId,
    student_id: studentId,
    status: 'active',
  })

  if (error) {
    // Aktif kayıt için kısmi tekil indeks: zaten kayıtlıysa
    if (error.code === '23505') return { error: 'Öğrenci zaten bu gruba kayıtlı.' }
    return { error: dbErr(error.code, error.message) }
  }

  revalidatePath(`/${tenantSlug}/gruplar/${grupId}`)
  return { success: true }
}

export async function kayitKaldir(
  tenantSlug: string,
  grupId: string,
  enrollmentId: string,
): Promise<{ error?: string; success?: boolean }> {
  const context = await requireModuleContext(tenantSlug, 'academics')
  const supabase = await createClient()
  const { data: enr } = await supabase
    .from('enrollments')
    .select('id')
    .eq('id', enrollmentId)
    .eq('class_group_id', grupId)
    .eq('tenant_id', context.tenant.id)
    .maybeSingle()
  if (!enr) return { error: 'Kayıt bulunamadı.' }
  // end_enrollment: kaydı kapatır; bireysel derste gelecekteki planlı dersleri de kaldırır.
  const { error } = await supabase.rpc('end_enrollment', {
    p_enrollment_id: enrollmentId,
    p_left_at: istanbulDateKey(new Date()),
  })
  if (error) return { error: dbErr(error.code, error.message) }

  revalidatePath(`/${tenantSlug}/gruplar/${grupId}`)
  return { success: true }
}
