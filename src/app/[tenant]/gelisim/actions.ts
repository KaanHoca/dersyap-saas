'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { hasPermission, requireModuleContext } from '@/lib/auth/tenant-context'
import { hasFeature } from '@/lib/modules/features'
import { createClient } from '@/lib/supabase/server'
import { emptyNull, fieldErrors, hataMesaji, HEPSI, type FormState, type Sonuc } from './ortak'

const YETKI_YOK = 'Bu işlem için yetkiniz yok.'

const seviyeSchema = z.object({
  scaleName: z.string().trim().min(1, 'Ölçek adı gerekli.').max(80),
  subjectId: z.preprocess((v) => (v === HEPSI ? null : emptyNull(v)), z.uuid().nullable()),
  name: z.string().trim().min(1, 'Seviye adı gerekli.').max(120),
  sortOrder: z.coerce.number().int().min(0, 'Sıra 0 veya daha büyük olmalı.').max(9999),
})

/** Seviye kataloğuna ekle (seviyeId yok) ya da düzenle. */
export async function seviyeKaydet(
  tenantSlug: string,
  seviyeId: string | null,
  _p: FormState,
  fd: FormData,
): Promise<FormState> {
  const parsed = seviyeSchema.safeParse({
    scaleName: fd.get('scaleName'),
    subjectId: fd.get('subjectId'),
    name: fd.get('name'),
    sortOrder: fd.get('sortOrder'),
  })
  if (!parsed.success) return { error: 'Formu kontrol edin.', fieldErrors: fieldErrors(parsed.error) }
  const d = parsed.data

  const context = await requireModuleContext(tenantSlug, 'music_progress')
  if (!hasFeature(context, 'music_progress.levels')) return { error: 'Bu özellik kapalı.' }
  if (!hasPermission(context, 'music_progress.catalog.manage')) return { error: YETKI_YOK }
  const supabase = await createClient()

  const row = { scale_name: d.scaleName, subject_id: d.subjectId, name: d.name, sort_order: d.sortOrder }
  const { error } = seviyeId
    ? await supabase.from('music_levels').update(row).eq('id', seviyeId).eq('tenant_id', context.tenant.id)
    : await supabase.from('music_levels').insert({ ...row, tenant_id: context.tenant.id })
  if (error) return { error: hataMesaji(error, seviyeId ? 'Seviye güncellenemedi.' : 'Seviye eklenemedi.') }
  revalidatePath(`/${tenantSlug}/gelisim`)
  return { success: true }
}

export async function seviyeDurumDegistir(
  tenantSlug: string,
  seviyeId: string,
  aktif: boolean,
): Promise<Sonuc> {
  const context = await requireModuleContext(tenantSlug, 'music_progress')
  if (!hasFeature(context, 'music_progress.levels')) return { error: 'Bu özellik kapalı.' }
  if (!hasPermission(context, 'music_progress.catalog.manage')) return { error: YETKI_YOK }
  const supabase = await createClient()
  const { error } = await supabase.from('music_levels').update({ is_active: aktif })
    .eq('id', seviyeId).eq('tenant_id', context.tenant.id)
  if (error) return { error: hataMesaji(error, 'Seviye güncellenemedi.') }
  revalidatePath(`/${tenantSlug}/gelisim`)
  return { success: true }
}

const kayitSchema = z.object({
  studentId: z.uuid({ message: 'Öğrenci seçin.' }),
  subjectId: z.preprocess((v) => (v === HEPSI ? null : emptyNull(v)), z.uuid().nullable()),
  levelId: z.uuid({ message: 'Seviye seçin.' }),
  achievedOn: z.iso.date({ message: 'Tarih geçersiz.' }),
  assessedBy: z.preprocess((v) => (v === HEPSI ? null : emptyNull(v)), z.uuid().nullable()),
  note: z.preprocess(emptyNull, z.string().trim().max(500).nullable()),
})

export async function seviyeKaydiEkle(
  tenantSlug: string,
  _p: FormState,
  fd: FormData,
): Promise<FormState> {
  const parsed = kayitSchema.safeParse({
    studentId: fd.get('studentId'),
    subjectId: fd.get('subjectId'),
    levelId: fd.get('levelId'),
    achievedOn: fd.get('achievedOn'),
    assessedBy: fd.get('assessedBy'),
    note: fd.get('note'),
  })
  if (!parsed.success) return { error: 'Formu kontrol edin.', fieldErrors: fieldErrors(parsed.error) }
  const d = parsed.data

  const context = await requireModuleContext(tenantSlug, 'music_progress')
  if (!hasFeature(context, 'music_progress.levels')) return { error: 'Bu özellik kapalı.' }
  if (!hasPermission(context, 'music_progress.record.manage')) return { error: YETKI_YOK }
  const supabase = await createClient()
  const { error } = await supabase.from('student_levels').insert({
    tenant_id: context.tenant.id,
    student_id: d.studentId,
    subject_id: d.subjectId,
    level_id: d.levelId,
    achieved_on: d.achievedOn,
    assessed_by: d.assessedBy,
    note: d.note,
  })
  if (error) return { error: hataMesaji(error, 'Seviye kaydı eklenemedi.') }
  revalidatePath(`/${tenantSlug}/gelisim`)
  return { success: true }
}

export async function seviyeKaydiSil(tenantSlug: string, kayitId: string): Promise<Sonuc> {
  const context = await requireModuleContext(tenantSlug, 'music_progress')
  if (!hasFeature(context, 'music_progress.levels')) return { error: 'Bu özellik kapalı.' }
  if (!hasPermission(context, 'music_progress.record.manage')) return { error: YETKI_YOK }
  const supabase = await createClient()
  // Sınavdan gelen kayıtlar (exam_candidate_id dolu) silinemez.
  const { error } = await supabase.from('student_levels').delete()
    .eq('id', kayitId).eq('tenant_id', context.tenant.id).is('exam_candidate_id', null)
  if (error) return { error: hataMesaji(error, 'Kayıt silinemedi.') }
  revalidatePath(`/${tenantSlug}/gelisim`)
  return { success: true }
}
