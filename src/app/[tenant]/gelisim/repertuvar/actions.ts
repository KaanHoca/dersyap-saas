'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { hasPermission, requireModuleContext } from '@/lib/auth/tenant-context'
import { hasFeature } from '@/lib/modules/features'
import { createClient } from '@/lib/supabase/server'
import { istanbulDateKey } from '@/lib/schedule'
import { emptyNull, fieldErrors, hataMesaji, HEPSI, type FormState, type Sonuc } from '../ortak'

const YETKI_YOK = 'Bu işlem için yetkiniz yok.'
const KAPALI = 'Bu özellik kapalı.'
const idOrNull = (v: unknown) => (v === HEPSI ? null : emptyNull(v))

const eserSchema = z.object({
  title: z.string().trim().min(1, 'Eser adı gerekli.').max(200),
  composer: z.preprocess(emptyNull, z.string().trim().max(160).nullable()),
  subjectId: z.preprocess(idOrNull, z.uuid().nullable()),
  levelId: z.preprocess(idOrNull, z.uuid().nullable()),
  notes: z.preprocess(emptyNull, z.string().trim().max(1000).nullable()),
})

export async function eserKaydet(
  tenantSlug: string,
  eserId: string | null,
  _p: FormState,
  fd: FormData,
): Promise<FormState> {
  const parsed = eserSchema.safeParse({
    title: fd.get('title'),
    composer: fd.get('composer'),
    subjectId: fd.get('subjectId'),
    levelId: fd.get('levelId'),
    notes: fd.get('notes'),
  })
  if (!parsed.success) return { error: 'Formu kontrol edin.', fieldErrors: fieldErrors(parsed.error) }
  const d = parsed.data

  const context = await requireModuleContext(tenantSlug, 'music_progress')
  if (!hasFeature(context, 'music_progress.repertoire')) return { error: KAPALI }
  if (!hasPermission(context, 'music_progress.catalog.manage')) return { error: YETKI_YOK }
  const supabase = await createClient()

  const row = { title: d.title, composer: d.composer, subject_id: d.subjectId, level_id: d.levelId, notes: d.notes }
  const { error } = eserId
    ? await supabase.from('repertoire_pieces').update(row).eq('id', eserId).eq('tenant_id', context.tenant.id)
    : await supabase.from('repertoire_pieces').insert({ ...row, tenant_id: context.tenant.id })
  if (error) return { error: hataMesaji(error, eserId ? 'Eser güncellenemedi.' : 'Eser eklenemedi.') }
  revalidatePath(`/${tenantSlug}/gelisim/repertuvar`)
  return { success: true }
}

export async function eserDurumDegistir(tenantSlug: string, eserId: string, aktif: boolean): Promise<Sonuc> {
  const context = await requireModuleContext(tenantSlug, 'music_progress')
  if (!hasFeature(context, 'music_progress.repertoire')) return { error: KAPALI }
  if (!hasPermission(context, 'music_progress.catalog.manage')) return { error: YETKI_YOK }
  const supabase = await createClient()
  const { error } = await supabase.from('repertoire_pieces').update({ is_active: aktif })
    .eq('id', eserId).eq('tenant_id', context.tenant.id)
  if (error) return { error: hataMesaji(error, 'Eser güncellenemedi.') }
  revalidatePath(`/${tenantSlug}/gelisim/repertuvar`)
  return { success: true }
}

const verSchema = z.object({
  studentId: z.uuid({ message: 'Öğrenci seçin.' }),
  pieceId: z.uuid({ message: 'Eser seçin.' }),
  teacherId: z.preprocess(idOrNull, z.uuid().nullable()),
  startedOn: z.iso.date({ message: 'Başlangıç tarihi geçersiz.' }),
})

export async function eserVer(tenantSlug: string, _p: FormState, fd: FormData): Promise<FormState> {
  const parsed = verSchema.safeParse({
    studentId: fd.get('studentId'),
    pieceId: fd.get('pieceId'),
    teacherId: fd.get('teacherId'),
    startedOn: fd.get('startedOn'),
  })
  if (!parsed.success) return { error: 'Formu kontrol edin.', fieldErrors: fieldErrors(parsed.error) }
  const d = parsed.data

  const context = await requireModuleContext(tenantSlug, 'music_progress')
  if (!hasFeature(context, 'music_progress.repertoire')) return { error: KAPALI }
  if (!hasPermission(context, 'music_progress.record.manage')) return { error: YETKI_YOK }
  const supabase = await createClient()
  const { error } = await supabase.from('student_repertoire').insert({
    tenant_id: context.tenant.id,
    student_id: d.studentId,
    piece_id: d.pieceId,
    teacher_id: d.teacherId,
    started_on: d.startedOn,
    status: 'assigned',
  })
  if (error) {
    if (error.code === '23505') return { error: 'Bu eser öğrencide zaten var.' }
    return { error: hataMesaji(error, 'Eser verilemedi.') }
  }
  revalidatePath(`/${tenantSlug}/gelisim/repertuvar`)
  return { success: true }
}

const durumSchema = z.enum(['assigned', 'learning', 'completed', 'performed'])

export async function repertuvarDurumGuncelle(
  tenantSlug: string,
  kayitId: string,
  durum: string,
): Promise<Sonuc> {
  const parsed = durumSchema.safeParse(durum)
  if (!parsed.success) return { error: 'Durum geçersiz.' }

  const context = await requireModuleContext(tenantSlug, 'music_progress')
  if (!hasFeature(context, 'music_progress.repertoire')) return { error: KAPALI }
  if (!hasPermission(context, 'music_progress.record.manage')) return { error: YETKI_YOK }
  const supabase = await createClient()

  const bitti = parsed.data === 'completed' || parsed.data === 'performed'
  const { error } = await supabase.from('student_repertoire')
    .update({ status: parsed.data, completed_on: bitti ? istanbulDateKey(new Date()) : null })
    .eq('id', kayitId).eq('tenant_id', context.tenant.id)
  if (error) return { error: hataMesaji(error, 'Durum güncellenemedi.') }
  revalidatePath(`/${tenantSlug}/gelisim/repertuvar`)
  return { success: true }
}

export async function repertuvarKaydiSil(tenantSlug: string, kayitId: string): Promise<Sonuc> {
  const context = await requireModuleContext(tenantSlug, 'music_progress')
  if (!hasFeature(context, 'music_progress.repertoire')) return { error: KAPALI }
  if (!hasPermission(context, 'music_progress.record.manage')) return { error: YETKI_YOK }
  const supabase = await createClient()
  const { error } = await supabase.from('student_repertoire').delete()
    .eq('id', kayitId).eq('tenant_id', context.tenant.id)
  if (error) return { error: hataMesaji(error, 'Kayıt silinemedi.') }
  revalidatePath(`/${tenantSlug}/gelisim/repertuvar`)
  return { success: true }
}
