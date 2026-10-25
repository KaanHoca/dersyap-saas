'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { hasPermission, requireModuleContext } from '@/lib/auth/tenant-context'
import { createClient } from '@/lib/supabase/server'
import { computeNet } from '@/lib/exams'

export type DenemeFormState = {
  error?: string
  fieldErrors?: Record<string, string>
  success?: boolean
}

const emptyNull = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? null : v)

const schema = z.object({
  name: z.string().trim().min(2, 'Deneme adı gerekli.').max(160),
  examDate: z.iso.date(),
  examType: z.enum(['tyt', 'ayt', 'ydt', 'lgs', 'practice', 'other']),
  wrongPenalty: z.coerce.number().gt(0, 'Ceza sıfırdan büyük olmalı.').max(100),
  totalQuestions: z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? null : v), z.coerce.number().int().min(1).max(1000).nullable()),
  description: z.preprocess(emptyNull, z.string().trim().max(1000).nullable()),
})

function parse(fd: FormData) {
  return schema.safeParse({
    name: fd.get('name'),
    examDate: fd.get('examDate'),
    examType: fd.get('examType') ?? 'tyt',
    wrongPenalty: fd.get('wrongPenalty'),
    totalQuestions: fd.get('totalQuestions'),
    description: fd.get('description'),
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

function toRow(d: z.infer<typeof schema>) {
  return {
    name: d.name,
    exam_date: d.examDate,
    exam_type: d.examType,
    wrong_penalty: d.wrongPenalty,
    total_questions: d.totalQuestions,
    description: d.description,
  }
}

export async function denemeEkle(tenantSlug: string, _p: DenemeFormState, fd: FormData): Promise<DenemeFormState> {
  const parsed = parse(fd)
  if (!parsed.success) return { error: 'Formu kontrol edin.', fieldErrors: fieldErrors(parsed.error) }
  const context = await requireModuleContext(tenantSlug, 'mock_exams')
  if (!hasPermission(context, 'mock_exams.exam.manage')) return { error: 'Bu işlem için yetkiniz yok.' }
  const supabase = await createClient()
  const { error } = await supabase.from('mock_exams').insert({
    tenant_id: context.tenant.id, branch_id: context.membership.branch_id, ...toRow(parsed.data),
  })
  if (error) return { error: 'Deneme eklenemedi.' }
  revalidatePath(`/${tenantSlug}/denemeler`)
  return { success: true }
}

export async function denemeGuncelle(tenantSlug: string, denemeId: string, _p: DenemeFormState, fd: FormData): Promise<DenemeFormState> {
  const parsed = parse(fd)
  if (!parsed.success) return { error: 'Formu kontrol edin.', fieldErrors: fieldErrors(parsed.error) }
  const context = await requireModuleContext(tenantSlug, 'mock_exams')
  if (!hasPermission(context, 'mock_exams.exam.manage')) return { error: 'Bu işlem için yetkiniz yok.' }
  const supabase = await createClient()
  const { error } = await supabase.from('mock_exams').update(toRow(parsed.data))
    .eq('id', denemeId).eq('tenant_id', context.tenant.id)
  if (error) return { error: 'Deneme güncellenemedi.' }
  revalidatePath(`/${tenantSlug}/denemeler`)
  revalidatePath(`/${tenantSlug}/denemeler/${denemeId}`)
  return { success: true }
}

export async function denemeSil(tenantSlug: string, denemeId: string): Promise<{ error?: string }> {
  const context = await requireModuleContext(tenantSlug, 'mock_exams')
  if (!hasPermission(context, 'mock_exams.exam.manage')) return { error: 'Bu işlem için yetkiniz yok.' }
  const supabase = await createClient()
  const { error } = await supabase.from('mock_exams').update({ deleted_at: new Date().toISOString() })
    .eq('id', denemeId).eq('tenant_id', context.tenant.id)
  if (error) return { error: 'Deneme silinemedi.' }
  revalidatePath(`/${tenantSlug}/denemeler`)
  return {}
}

export async function sonuclariKaydet(
  tenantSlug: string,
  denemeId: string,
  penalty: number,
  marksJson: string,
): Promise<{ error?: string; saved?: number }> {
  const context = await requireModuleContext(tenantSlug, 'mock_exams')
  if (!hasPermission(context, 'mock_exams.result.manage')) return { error: 'Bu işlem için yetkiniz yok.' }

  let marks: { studentId: string; correct: number; wrong: number; blank: number }[]
  try {
    marks = JSON.parse(marksJson)
  } catch {
    return { error: 'Sonuç verisi okunamadı.' }
  }
  const dolu = marks.filter((m) => m.correct || m.wrong || m.blank)
  if (dolu.length === 0) return { saved: 0 }

  const supabase = await createClient()
  const rows = dolu.map((m) => ({
    tenant_id: context.tenant.id,
    mock_exam_id: denemeId,
    student_id: m.studentId,
    correct: m.correct,
    wrong: m.wrong,
    blank: m.blank,
    net: computeNet(m.correct, m.wrong, penalty),
  }))
  const { error } = await supabase.from('mock_exam_results').upsert(rows, { onConflict: 'mock_exam_id,student_id' })
  if (error) return { error: 'Sonuçlar kaydedilemedi.' }
  revalidatePath(`/${tenantSlug}/denemeler/${denemeId}`)
  return { saved: rows.length }
}
