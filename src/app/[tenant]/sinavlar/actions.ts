'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { requireModuleContext } from '@/lib/auth/tenant-context'
import { createClient } from '@/lib/supabase/server'
import { computeNet } from '@/lib/exams'

export type SinavFormState = {
  error?: string
  fieldErrors?: Record<string, string>
  success?: boolean
  createdId?: string
}

const bosNull = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? null : v)
const numNull = (v: unknown) => {
  if (typeof v !== 'string' || v.trim() === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : v
}

const schema = z.object({
  name: z.string().trim().min(2, 'Sınav adı en az 2 karakter olmalı.').max(120),
  examType: z.enum(['tyt', 'ayt', 'lgs', 'practice', 'quiz', 'other']),
  examDate: z.iso.date({ message: 'Sınav tarihi gerekli.' }),
  totalQuestions: z.preprocess(numNull, z.number().int().min(1).max(1000).nullable()),
  wrongPenalty: z.preprocess(numNull, z.number().positive().max(10)),
  description: z.preprocess(bosNull, z.string().trim().max(500).nullable()),
})

function fieldErrors(e: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {}
  for (const i of e.issues) {
    const f = i.path[0]
    if (typeof f === 'string' && !out[f]) out[f] = i.message
  }
  return out
}

function parse(fd: FormData) {
  return schema.safeParse({
    name: fd.get('name'),
    examType: fd.get('examType') ?? 'practice',
    examDate: fd.get('examDate'),
    totalQuestions: fd.get('totalQuestions'),
    wrongPenalty: fd.get('wrongPenalty') || '4',
    description: fd.get('description'),
  })
}

export async function sinavEkle(tenantSlug: string, _p: SinavFormState, fd: FormData): Promise<SinavFormState> {
  const parsed = parse(fd)
  if (!parsed.success) return { error: 'Formu kontrol edin.', fieldErrors: fieldErrors(parsed.error) }

  const context = await requireModuleContext(tenantSlug, 'performance')
  const supabase = await createClient()
  const d = parsed.data
  const { data, error } = await supabase.from('exams').insert({
    tenant_id: context.tenant.id,
    name: d.name,
    exam_type: d.examType,
    exam_date: d.examDate,
    total_questions: d.totalQuestions,
    wrong_penalty: d.wrongPenalty,
    description: d.description,
  }).select('id').single()

  if (error || !data) {
    if (error?.code === '42501' || error?.code === 'PGRST301') return { error: 'Bu işlem için yetkiniz yok.' }
    return { error: 'Sınav oluşturulamadı.' }
  }
  revalidatePath(`/${tenantSlug}/sinavlar`)
  return { success: true, createdId: data.id }
}

export async function sinavGuncelle(tenantSlug: string, sinavId: string, _p: SinavFormState, fd: FormData): Promise<SinavFormState> {
  const parsed = parse(fd)
  if (!parsed.success) return { error: 'Formu kontrol edin.', fieldErrors: fieldErrors(parsed.error) }

  const supabase = await createClient()
  const d = parsed.data
  const { error } = await supabase.from('exams').update({
    name: d.name, exam_type: d.examType, exam_date: d.examDate,
    total_questions: d.totalQuestions, wrong_penalty: d.wrongPenalty, description: d.description,
  }).eq('id', sinavId)
  if (error) return { error: 'Sınav güncellenemedi.' }
  revalidatePath(`/${tenantSlug}/sinavlar`)
  revalidatePath(`/${tenantSlug}/sinavlar/${sinavId}`)
  return { success: true }
}

export async function sinavSil(tenantSlug: string, sinavId: string): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { error } = await supabase.from('exams').update({ deleted_at: new Date().toISOString() }).eq('id', sinavId)
  if (error) return { error: 'Sınav silinemedi.' }
  revalidatePath(`/${tenantSlug}/sinavlar`)
  return {}
}

const resultSchema = z.object({
  studentId: z.uuid(),
  correct: z.number().int().min(0),
  wrong: z.number().int().min(0),
  blank: z.number().int().min(0),
})

/**
 * Bir sınavın sonuçlarını toplu kaydeder. Net, sınavın yanlış cezasıyla
 * hesaplanır. Boş/sıfır girilen öğrenciler atlanır (girilmemiş sayılır).
 */
export async function sonuclariKaydet(
  tenantSlug: string,
  sinavId: string,
  penalty: number,
  marksJson: string,
): Promise<{ error?: string; success?: boolean; saved?: number }> {
  const context = await requireModuleContext(tenantSlug, 'performance')
  const supabase = await createClient()

  let marks: Array<z.infer<typeof resultSchema>>
  try {
    marks = z.array(resultSchema).max(1000).parse(JSON.parse(marksJson))
  } catch {
    return { error: 'Sonuç verisi geçersiz.' }
  }

  // Sadece en az bir değer girilmiş öğrenciler
  const filled = marks.filter((m) => m.correct > 0 || m.wrong > 0 || m.blank > 0)
  if (filled.length === 0) return { error: 'Kaydedilecek sonuç yok.' }

  const rows = filled.map((m) => ({
    tenant_id: context.tenant.id,
    exam_id: sinavId,
    student_id: m.studentId,
    correct: m.correct,
    wrong: m.wrong,
    blank: m.blank,
    net: computeNet(m.correct, m.wrong, penalty),
  }))

  const { error } = await supabase.from('exam_results').upsert(rows, { onConflict: 'exam_id,student_id' })
  if (error) {
    if (error.code === '42501' || error.code === 'PGRST301') return { error: 'Bu işlem için yetkiniz yok.' }
    return { error: 'Sonuçlar kaydedilemedi.' }
  }

  revalidatePath(`/${tenantSlug}/sinavlar/${sinavId}`)
  return { success: true, saved: filled.length }
}
