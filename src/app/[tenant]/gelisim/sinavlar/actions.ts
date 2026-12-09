'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { hasPermission, requireModuleContext } from '@/lib/auth/tenant-context'
import { hasFeature } from '@/lib/modules/features'
import { createClient } from '@/lib/supabase/server'
import { emptyNull, fieldErrors, hataMesaji, HEPSI, type FormState, type Sonuc } from '../ortak'

const YETKI_YOK = 'Bu işlem için yetkiniz yok.'
const KAPALI = 'Bu özellik kapalı.'
const idOrNull = (v: unknown) => (v === HEPSI ? null : emptyNull(v))

const sinavSchema = z.object({
  name: z.string().trim().min(1, 'Sınav adı gerekli.').max(200),
  examBoard: z.enum(['internal', 'abrsm', 'trinity', 'conservatory', 'other'], { message: 'Kurum seçin.' }),
  subjectId: z.preprocess(idOrNull, z.uuid().nullable()),
  levelId: z.preprocess(idOrNull, z.uuid().nullable()),
  examDate: z.iso.date({ message: 'Tarih geçersiz.' }),
  location: z.preprocess(emptyNull, z.string().trim().max(160).nullable()),
  sections: z.string().trim().max(500),
  maxScore: z.coerce.number().positive('Maks puan 0\'dan büyük olmalı.').max(9999),
  notes: z.preprocess(emptyNull, z.string().trim().max(1000).nullable()),
})

/** "Gam, Eser, Deşifre" -> ["Gam", "Eser", "Deşifre"] (tekrarsız, boşsuz). */
function bolumleriAyir(metin: string): string[] {
  const out: string[] = []
  for (const parca of metin.split(',')) {
    const t = parca.trim()
    if (t && !out.includes(t)) out.push(t)
  }
  return out
}

export async function sinavKaydet(
  tenantSlug: string,
  sinavId: string | null,
  _p: FormState,
  fd: FormData,
): Promise<FormState> {
  const parsed = sinavSchema.safeParse({
    name: fd.get('name'),
    examBoard: fd.get('examBoard'),
    subjectId: fd.get('subjectId'),
    levelId: fd.get('levelId'),
    examDate: fd.get('examDate'),
    location: fd.get('location'),
    sections: fd.get('sections') ?? '',
    maxScore: fd.get('maxScore'),
    notes: fd.get('notes'),
  })
  if (!parsed.success) return { error: 'Formu kontrol edin.', fieldErrors: fieldErrors(parsed.error) }
  const d = parsed.data

  const context = await requireModuleContext(tenantSlug, 'music_progress')
  if (!hasFeature(context, 'music_progress.exams')) return { error: KAPALI }
  if (!hasPermission(context, 'music_progress.record.manage')) return { error: YETKI_YOK }
  const supabase = await createClient()

  const row = {
    name: d.name,
    exam_board: d.examBoard,
    subject_id: d.subjectId,
    level_id: d.levelId,
    exam_date: d.examDate,
    location: d.location,
    sections: bolumleriAyir(d.sections),
    max_score: d.maxScore,
    notes: d.notes,
  }
  const { error } = sinavId
    ? await supabase.from('music_exams').update(row).eq('id', sinavId).eq('tenant_id', context.tenant.id)
    : await supabase.from('music_exams').insert({ ...row, tenant_id: context.tenant.id })
  if (error) return { error: hataMesaji(error, sinavId ? 'Sınav güncellenemedi.' : 'Sınav eklenemedi.') }
  revalidatePath(`/${tenantSlug}/gelisim/sinavlar`)
  if (sinavId) revalidatePath(`/${tenantSlug}/gelisim/sinavlar/${sinavId}`)
  return { success: true }
}

export async function sinavSil(tenantSlug: string, sinavId: string): Promise<Sonuc> {
  const context = await requireModuleContext(tenantSlug, 'music_progress')
  if (!hasFeature(context, 'music_progress.exams')) return { error: KAPALI }
  if (!hasPermission(context, 'music_progress.record.manage')) return { error: YETKI_YOK }
  const supabase = await createClient()
  const { error } = await supabase.from('music_exams').update({ deleted_at: new Date().toISOString() })
    .eq('id', sinavId).eq('tenant_id', context.tenant.id)
  if (error) return { error: hataMesaji(error, 'Sınav silinemedi.') }
  revalidatePath(`/${tenantSlug}/gelisim/sinavlar`)
  return { success: true }
}
