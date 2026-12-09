'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { hasPermission, requireModuleContext } from '@/lib/auth/tenant-context'
import { hasFeature } from '@/lib/modules/features'
import { createClient } from '@/lib/supabase/server'
import { hataMesaji, type Sonuc } from '../../ortak'

const YETKI_YOK = 'Bu işlem için yetkiniz yok.'
const KAPALI = 'Bu özellik kapalı.'

export async function adayEkle(tenantSlug: string, sinavId: string, studentId: string): Promise<Sonuc> {
  const parsed = z.object({ sinavId: z.uuid(), studentId: z.uuid({ message: 'Öğrenci seçin.' }) })
    .safeParse({ sinavId, studentId })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Öğrenci seçin.' }

  const context = await requireModuleContext(tenantSlug, 'music_progress')
  if (!hasFeature(context, 'music_progress.exams')) return { error: KAPALI }
  if (!hasPermission(context, 'music_progress.record.manage')) return { error: YETKI_YOK }
  const supabase = await createClient()
  const { error } = await supabase.from('music_exam_candidates').insert({
    tenant_id: context.tenant.id,
    exam_id: parsed.data.sinavId,
    student_id: parsed.data.studentId,
  })
  if (error) {
    if (error.code === '23505') return { error: 'Bu öğrenci zaten aday.' }
    return { error: hataMesaji(error, 'Aday eklenemedi.') }
  }
  revalidatePath(`/${tenantSlug}/gelisim/sinavlar/${sinavId}`)
  return { success: true }
}

export async function adayCikar(tenantSlug: string, sinavId: string, adayId: string): Promise<Sonuc> {
  const context = await requireModuleContext(tenantSlug, 'music_progress')
  if (!hasFeature(context, 'music_progress.exams')) return { error: KAPALI }
  if (!hasPermission(context, 'music_progress.record.manage')) return { error: YETKI_YOK }
  const supabase = await createClient()
  const { error } = await supabase.from('music_exam_candidates').delete()
    .eq('id', adayId).eq('exam_id', sinavId).eq('tenant_id', context.tenant.id)
  if (error) return { error: hataMesaji(error, 'Aday çıkarılamadı.') }
  revalidatePath(`/${tenantSlug}/gelisim/sinavlar/${sinavId}`)
  return { success: true }
}

const satirSchema = z.array(z.object({
  candidateId: z.uuid(),
  scores: z.record(z.string(), z.number().min(0, 'Puan negatif olamaz.')),
  result: z.enum(['pending', 'distinction', 'merit', 'pass', 'fail', 'absent']),
  note: z.string().trim().max(500),
})).max(500)

/** Tüm adayların bölüm puanı, sonuç ve notunu tek seferde kaydeder. */
export async function sonuclariKaydet(
  tenantSlug: string,
  sinavId: string,
  satirlarJson: string,
): Promise<Sonuc & { saved?: number }> {
  let ham: unknown
  try { ham = JSON.parse(satirlarJson) } catch { return { error: 'Geçersiz veri.' } }
  const parsed = satirSchema.safeParse(ham)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Geçersiz veri.' }

  const context = await requireModuleContext(tenantSlug, 'music_progress')
  if (!hasFeature(context, 'music_progress.exams')) return { error: KAPALI }
  if (!hasPermission(context, 'music_progress.record.manage')) return { error: YETKI_YOK }
  const supabase = await createClient()

  const { data: exam } = await supabase.from('music_exams').select('id, max_score')
    .eq('id', sinavId).eq('tenant_id', context.tenant.id).is('deleted_at', null).single()
  if (!exam) return { error: 'Sınav bulunamadı.' }
  const max = Number(exam.max_score)
  for (const s of parsed.data) {
    for (const v of Object.values(s.scores)) {
      if (v > max) return { error: `Bir bölüm puanı sınavın maksimum puanını (${max}) aşamaz.` }
    }
  }

  let saved = 0
  for (const s of parsed.data) {
    const { error } = await supabase.from('music_exam_candidates')
      .update({ section_scores: s.scores, result: s.result, note: s.note === '' ? null : s.note })
      .eq('id', s.candidateId).eq('exam_id', sinavId).eq('tenant_id', context.tenant.id)
    if (error) return { error: hataMesaji(error, 'Sonuçlar kaydedilemedi.'), saved }
    saved++
  }
  revalidatePath(`/${tenantSlug}/gelisim/sinavlar/${sinavId}`)
  revalidatePath(`/${tenantSlug}/gelisim`)
  return { success: true, saved }
}
