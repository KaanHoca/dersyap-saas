'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { hasPermission, requireModuleContext } from '@/lib/auth/tenant-context'
import type { TenantContext } from '@/lib/auth/types'
import { ozellikKolonlari } from '@/lib/modules/features'
import { createClient } from '@/lib/supabase/server'
import { computeNet } from '@/lib/exams'
import { sinavCezasi } from './ceza'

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

function dbErr(code: string | undefined, fallback: string): string {
  if (code === '42501' || code === 'PGRST301') return 'Bu işlem için yetkiniz yok.'
  return fallback
}

/**
 * Kapalı özelliklerin kolonları yazılmaz; gizli veri korunur. Yanlış cezası
 * kapalıyken wrong_penalty hiç yazılmaz: yeni sınavda veritabanı varsayılanı,
 * mevcut sınavda önceki değer kalır. Net hesabında ceza 0 sayılır.
 */
function toRow(context: TenantContext, d: z.infer<typeof schema>) {
  return ozellikKolonlari(context, {
    name: d.name,
    exam_type: d.examType,
    exam_date: d.examDate,
    total_questions: d.totalQuestions,
    wrong_penalty: d.wrongPenalty,
    description: d.description,
  }, {
    'performance.penalty': ['wrong_penalty'],
  })
}

export async function sinavEkle(tenantSlug: string, _p: SinavFormState, fd: FormData): Promise<SinavFormState> {
  const parsed = parse(fd)
  if (!parsed.success) return { error: 'Formu kontrol edin.', fieldErrors: fieldErrors(parsed.error) }

  const context = await requireModuleContext(tenantSlug, 'performance')
  if (!hasPermission(context, 'performance.exam.manage')) return { error: 'Bu işlem için yetkiniz yok.' }
  const supabase = await createClient()
  const { data, error } = await supabase.from('exams').insert({
    tenant_id: context.tenant.id,
    ...toRow(context, parsed.data),
  }).select('id').single()

  if (error || !data) return { error: dbErr(error?.code, 'Sınav oluşturulamadı.') }
  revalidatePath(`/${tenantSlug}/sinavlar`)
  return { success: true, createdId: data.id }
}

export async function sinavGuncelle(tenantSlug: string, sinavId: string, _p: SinavFormState, fd: FormData): Promise<SinavFormState> {
  const parsed = parse(fd)
  if (!parsed.success) return { error: 'Formu kontrol edin.', fieldErrors: fieldErrors(parsed.error) }

  const context = await requireModuleContext(tenantSlug, 'performance')
  if (!hasPermission(context, 'performance.exam.manage')) return { error: 'Bu işlem için yetkiniz yok.' }
  const supabase = await createClient()
  const { error } = await supabase.from('exams')
    .update(toRow(context, parsed.data))
    .eq('id', sinavId)
    .eq('tenant_id', context.tenant.id)
  if (error) return { error: dbErr(error.code, 'Sınav güncellenemedi.') }
  revalidatePath(`/${tenantSlug}/sinavlar`)
  revalidatePath(`/${tenantSlug}/sinavlar/${sinavId}`)
  return { success: true }
}

export async function sinavSil(tenantSlug: string, sinavId: string): Promise<{ error?: string }> {
  const context = await requireModuleContext(tenantSlug, 'performance')
  if (!hasPermission(context, 'performance.exam.manage')) return { error: 'Bu işlem için yetkiniz yok.' }
  const supabase = await createClient()
  const { error } = await supabase.from('exams')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', sinavId)
    .eq('tenant_id', context.tenant.id)
  if (error) return { error: dbErr(error.code, 'Sınav silinemedi.') }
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
 * Bir sınavın sonuçlarını toplu kaydeder. Net, sınavın veritabanındaki yanlış
 * cezasıyla hesaplanır (istemciden gelen değere güvenilmez). Boş/sıfır
 * girilen öğrenciler atlanır (girilmemiş sayılır).
 */
export async function sonuclariKaydet(
  tenantSlug: string,
  sinavId: string,
  marksJson: string,
): Promise<{ error?: string; success?: boolean; saved?: number }> {
  const context = await requireModuleContext(tenantSlug, 'performance')
  if (!hasPermission(context, 'performance.result.manage')) return { error: 'Bu işlem için yetkiniz yok.' }
  const supabase = await createClient()

  const { data: exam } = await supabase
    .from('exams')
    .select('wrong_penalty')
    .eq('id', sinavId)
    .eq('tenant_id', context.tenant.id)
    .is('deleted_at', null)
    .single()
  if (!exam) return { error: 'Sınav bulunamadı.' }
  const penalty = sinavCezasi(context, exam.wrong_penalty)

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
  if (error) return { error: dbErr(error.code, 'Sonuçlar kaydedilemedi.') }

  revalidatePath(`/${tenantSlug}/sinavlar/${sinavId}`)
  return { success: true, saved: filled.length }
}
