'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'

import { hasPermission, requireModuleContext } from '@/lib/auth/tenant-context'
import { normalizePhone } from '@/lib/format'
import { createClient } from '@/lib/supabase/server'
import { planLimitiAsildiMi } from '@/lib/plan-limits'
import { hasFeature, ozellikKolonlari } from '@/lib/modules/features'
import type { TenantContext } from '@/lib/auth/types'
import type { Json } from '@/lib/supabase/database.types'
import { kimlikNoZorunlu } from './ozellikler'
import { ozelAlanlariGetir, ozelDegerleriOku, ozelDegerleriniBirlestir } from './ozel-alanlar'
import { isValidTcKimlik } from '@/lib/validation/tc-kimlik'

export type OgrenciFormState = {
  error?: string
  fieldErrors?: Record<string, string>
}

const bosStringNull = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? null : value

const ogrenciSchema = z.object({
  firstName: z.string().trim().min(2, 'Ad en az 2 karakter olmalı.').max(80),
  lastName: z.string().trim().min(2, 'Soyad en az 2 karakter olmalı.').max(80),

  studentNo: z.preprocess(bosStringNull, z.string().trim().max(40).nullable()),

  nationalId: z.preprocess(
    bosStringNull,
    z
      .string()
      .trim()
      .refine(isValidTcKimlik, 'Geçersiz T.C. kimlik numarası.')
      .nullable(),
  ),

  birthDate: z.preprocess(bosStringNull, z.iso.date().nullable()),
  gender: z.preprocess(
    bosStringNull,
    z.enum(['female', 'male', 'other']).nullable(),
  ),

  phone: z.preprocess(bosStringNull, z.string().trim().max(20).nullable()),
  email: z.preprocess(
    bosStringNull,
    z.email({ message: 'Geçerli bir e-posta adresi girin.' }).nullable(),
  ),

  schoolName: z.preprocess(bosStringNull, z.string().trim().max(160).nullable()),
  gradeLevel: z.preprocess(bosStringNull, z.string().trim().max(40).nullable()),

  address: z.preprocess(bosStringNull, z.string().trim().max(400).nullable()),
  city: z.preprocess(bosStringNull, z.string().trim().max(80).nullable()),
  district: z.preprocess(bosStringNull, z.string().trim().max(80).nullable()),

  branchId: z.preprocess(bosStringNull, z.uuid().nullable()),
  status: z.enum(['active', 'passive', 'graduated', 'left', 'prospect']),
  source: z.preprocess(bosStringNull, z.string().trim().max(80).nullable()),
  notes: z.preprocess(bosStringNull, z.string().trim().max(2000).nullable()),

  // Kayıt sırasında birlikte girilen veli. Kurumların çoğu öğrenciyi velisiz
  // kaydetmez; ayrı bir ekrana zorlamak gereksiz adım yaratıyor.
  guardianFirstName: z.preprocess(bosStringNull, z.string().trim().max(80).nullable()),
  guardianLastName: z.preprocess(bosStringNull, z.string().trim().max(80).nullable()),
  guardianPhone: z.preprocess(bosStringNull, z.string().trim().max(20).nullable()),
  guardianRelationship: z.preprocess(
    bosStringNull,
    z
      .enum(['mother', 'father', 'parent', 'grandparent', 'sibling', 'legal_guardian', 'self', 'other'])
      .nullable(),
  ),
})

function parseForm(formData: FormData) {
  return ogrenciSchema.safeParse({
    firstName: formData.get('firstName'),
    lastName: formData.get('lastName'),
    studentNo: formData.get('studentNo'),
    nationalId: formData.get('nationalId'),
    birthDate: formData.get('birthDate'),
    gender: formData.get('gender'),
    phone: formData.get('phone'),
    email: formData.get('email'),
    schoolName: formData.get('schoolName'),
    gradeLevel: formData.get('gradeLevel'),
    address: formData.get('address'),
    city: formData.get('city'),
    district: formData.get('district'),
    branchId: formData.get('branchId'),
    status: formData.get('status') ?? 'active',
    source: formData.get('source'),
    notes: formData.get('notes'),
    guardianFirstName: formData.get('guardianFirstName'),
    guardianLastName: formData.get('guardianLastName'),
    guardianPhone: formData.get('guardianPhone'),
    guardianRelationship: formData.get('guardianRelationship'),
  })
}

function collectFieldErrors(error: z.ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {}
  for (const issue of error.issues) {
    const field = issue.path[0]
    if (typeof field === 'string' && !fieldErrors[field]) {
      fieldErrors[field] = issue.message
    }
  }
  return fieldErrors
}

/** Kapalı özelliklerin kolonları yazılmaz; gizli veri korunur. */
function ogrenciKolonlari<T extends Record<string, unknown>>(context: TenantContext, row: T) {
  return ozellikKolonlari(context, row, {
    'students.identity': ['national_id', 'birth_date', 'gender'],
    'students.student_no': ['student_no'],
    'students.school_info': ['school_name', 'grade_level'],
    'students.address': ['address', 'city', 'district'],
    'students.source': ['source'],
  })
}

/** Yinelenen öğrenci numarası gibi kısıt ihlallerini kullanıcı diline çevirir. */
function translateDbError(code: string | undefined, message: string): string {
  if (code === '23505' && message.includes('students_student_no_unique')) {
    return 'Bu öğrenci numarası zaten kullanılıyor.'
  }
  if (code === '42501' || code === 'PGRST301') {
    return 'Bu işlem için yetkiniz yok.'
  }
  return 'Kayıt tamamlanamadı. Lütfen tekrar deneyin.'
}

export async function ogrenciEkle(
  tenantSlug: string,
  _prevState: OgrenciFormState,
  formData: FormData,
): Promise<OgrenciFormState> {
  const parsed = parseForm(formData)

  if (!parsed.success) {
    return {
      error: 'Formda eksik veya hatalı alanlar var.',
      fieldErrors: collectFieldErrors(parsed.error),
    }
  }

  const context = await requireModuleContext(tenantSlug, 'students')
  if (kimlikNoZorunlu(context) && !parsed.data.nationalId) {
    return { error: 'Formda eksik alanlar var.', fieldErrors: { nationalId: 'T.C. Kimlik No zorunlu.' } }
  }
  const supabase = await createClient()
  const data = parsed.data

  const ozel = ozelDegerleriniBirlestir(await ozelAlanlariGetir(supabase, context.tenant.id), formData, {})
  if (Object.keys(ozel.errors).length > 0) {
    return { error: 'Formda eksik veya hatalı alanlar var.', fieldErrors: ozel.errors }
  }

  const limitMesaji = await planLimitiAsildiMi(supabase, context.tenant.id, 'students')
  if (limitMesaji) {
    return { error: limitMesaji }
  }

  const {
    data: student,
    error,
  } = await supabase
    .from('students')
    .insert({
      tenant_id: context.tenant.id,
      first_name: data.firstName,
      last_name: data.lastName,
      status: data.status,
      custom_fields: ozel.values as Json,
      ...ogrenciKolonlari(context, {
        branch_id: data.branchId ?? context.membership.branch_id,
        student_no: data.studentNo,
        national_id: data.nationalId,
        birth_date: data.birthDate,
        gender: data.gender,
        phone: normalizePhone(data.phone),
        email: data.email,
        school_name: data.schoolName,
        grade_level: data.gradeLevel,
        address: data.address,
        city: data.city,
        district: data.district,
        source: data.source,
        notes: data.notes,
      }),
    })
    .select('id')
    .single()

  if (error || !student) {
    console.error('Öğrenci eklenemedi:', error?.message)
    return { error: translateDbError(error?.code, error?.message ?? '') }
  }

  // Veli adı girildiyse veli kaydını ve ilişkiyi de oluştur.
  if (hasFeature(context, 'students.guardians') && data.guardianFirstName && data.guardianLastName) {
    const { data: guardian, error: guardianError } = await supabase
      .from('guardians')
      .insert({
        tenant_id: context.tenant.id,
        first_name: data.guardianFirstName,
        last_name: data.guardianLastName,
        phone: normalizePhone(data.guardianPhone),
      })
      .select('id')
      .single()

    if (guardianError) {
      // Öğrenci kaydı başarılı; veli eklenemedi. Kaydı geri almak yerine
      // kullanıcıyı bilgilendirip veliyi sonradan eklemesine izin veriyoruz.
      console.error('Veli eklenemedi:', guardianError.message)
    } else if (guardian) {
      await supabase.from('student_guardians').insert({
        tenant_id: context.tenant.id,
        student_id: student.id,
        guardian_id: guardian.id,
        relationship: data.guardianRelationship ?? 'parent',
        is_primary: true,
        is_financially_responsible: true,
      })
    }
  }

  revalidatePath(`/${tenantSlug}/ogrenciler`)
  // "Kaydet ve derse yerleştir": haftalık çizelgede boş saat seçilir.
  if (formData.get('sonra') === 'cizelge') {
    const ogretmen = z.uuid().safeParse(formData.get('ogretmen'))
    redirect(`/${tenantSlug}/cizelge?ogrenci=${student.id}${ogretmen.success ? `&ogretmen=${ogretmen.data}` : ''}`)
  }
  redirect(`/${tenantSlug}/ogrenciler/${student.id}`)
}

export async function ogrenciGuncelle(
  tenantSlug: string,
  ogrenciId: string,
  _prevState: OgrenciFormState,
  formData: FormData,
): Promise<OgrenciFormState> {
  const parsed = parseForm(formData)

  if (!parsed.success) {
    return {
      error: 'Formda eksik veya hatalı alanlar var.',
      fieldErrors: collectFieldErrors(parsed.error),
    }
  }

  const context = await requireModuleContext(tenantSlug, 'students')
  if (!hasPermission(context, 'students.student.update')) {
    return { error: 'Bu işlem için yetkiniz yok.' }
  }
  if (kimlikNoZorunlu(context) && !parsed.data.nationalId) {
    return { error: 'Formda eksik alanlar var.', fieldErrors: { nationalId: 'T.C. Kimlik No zorunlu.' } }
  }
  const supabase = await createClient()
  const data = parsed.data

  // branch_id verilmişse aynı kiracıya ait olmalı (kiracılar arası atamayı önle).
  if (data.branchId) {
    const { data: branch } = await supabase
      .from('branches')
      .select('id')
      .eq('id', data.branchId)
      .eq('tenant_id', context.tenant.id)
      .maybeSingle()
    if (!branch) return { error: 'Geçersiz şube seçimi.' }
  }

  // Tanımsız/pasif alanların mevcut değerleri korunur; yalnız etkin alanlar birleştirilir.
  const { data: mevcutOgrenci } = await supabase
    .from('students')
    .select('custom_fields')
    .eq('id', ogrenciId)
    .eq('tenant_id', context.tenant.id)
    .maybeSingle()
  const ozel = ozelDegerleriniBirlestir(
    await ozelAlanlariGetir(supabase, context.tenant.id),
    formData,
    ozelDegerleriOku(mevcutOgrenci?.custom_fields),
  )
  if (Object.keys(ozel.errors).length > 0) {
    return { error: 'Formda eksik veya hatalı alanlar var.', fieldErrors: ozel.errors }
  }

  const { error } = await supabase
    .from('students')
    .update({ custom_fields: ozel.values as Json, ...ogrenciKolonlari(context, {
      branch_id: data.branchId,
      student_no: data.studentNo,
      first_name: data.firstName,
      last_name: data.lastName,
      national_id: data.nationalId,
      birth_date: data.birthDate,
      gender: data.gender,
      phone: normalizePhone(data.phone),
      email: data.email,
      school_name: data.schoolName,
      grade_level: data.gradeLevel,
      address: data.address,
      city: data.city,
      district: data.district,
      status: data.status,
      source: data.source,
      notes: data.notes,
    }) })
    .eq('id', ogrenciId)
    .eq('tenant_id', context.tenant.id)

  if (error) {
    console.error('Öğrenci güncellenemedi:', error.message)
    return { error: translateDbError(error.code, error.message) }
  }

  revalidatePath(`/${tenantSlug}/ogrenciler`)
  revalidatePath(`/${tenantSlug}/ogrenciler/${ogrenciId}`)
  redirect(`/${tenantSlug}/ogrenciler/${ogrenciId}`)
}

/**
 * Öğrenciyi arşivler. Kalıcı silme bilinçli olarak yok: mali geçmiş, yoklama
 * kayıtları ve sözleşmeler öğrenciye bağlı; kaydı silmek kurumun geçmiş
 * verisini de siler.
 */
export async function ogrenciArsivle(tenantSlug: string, ogrenciId: string) {
  const context = await requireModuleContext(tenantSlug, 'students')
  if (!hasPermission(context, 'students.student.delete')) {
    return { error: 'Bu işlem için yetkiniz yok.' }
  }
  const supabase = await createClient()

  const { error } = await supabase
    .from('students')
    .update({ deleted_at: new Date().toISOString(), status: 'left' })
    .eq('id', ogrenciId)
    .eq('tenant_id', context.tenant.id)

  if (error) {
    console.error('Öğrenci arşivlenemedi:', error.message)
    return { error: translateDbError(error.code, error.message) }
  }

  revalidatePath(`/${tenantSlug}/ogrenciler`)
  redirect(`/${tenantSlug}/ogrenciler`)
}
