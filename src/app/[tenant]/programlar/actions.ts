'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { requireModuleContext } from '@/lib/auth/tenant-context'
import type { TenantContext } from '@/lib/auth/types'
import { ozellikKolonlari } from '@/lib/modules/features'
import { createClient } from '@/lib/supabase/server'

export type ProgramFormState = {
  error?: string
  fieldErrors?: Record<string, string>
  success?: boolean
}

const bosNull = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? null : v)

// Sayı alanları formdan string gelir; boşsa null, doluysa sayıya çevrilir.
const sayiNull = (v: unknown) => {
  if (typeof v !== 'string' || v.trim() === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : v // geçersizse ham bırak, zod yakalasın
}

const schema = z.object({
  name: z.string().trim().min(2, 'Program adı en az 2 karakter olmalı.').max(120),
  code: z.preprocess(bosNull, z.string().trim().max(20).nullable()),
  subjectId: z.preprocess(bosNull, z.uuid().nullable()),
  level: z.preprocess(bosNull, z.string().trim().max(40).nullable()),
  description: z.preprocess(bosNull, z.string().trim().max(1000).nullable()),

  durationWeeks: z.preprocess(sayiNull, z.number().int().min(1).max(520).nullable()),
  totalSessions: z.preprocess(sayiNull, z.number().int().min(1).max(2000).nullable()),
  sessionMinutes: z.preprocess(
    sayiNull,
    z.number().int().min(5, 'En az 5 dakika.').max(600, 'En fazla 600 dakika.'),
  ),
  defaultFee: z.preprocess(sayiNull, z.number().min(0, 'Ücret negatif olamaz.').nullable()),
})

function parse(formData: FormData) {
  return schema.safeParse({
    name: formData.get('name'),
    code: formData.get('code'),
    subjectId: formData.get('subjectId'),
    level: formData.get('level'),
    description: formData.get('description'),
    durationWeeks: formData.get('durationWeeks'),
    totalSessions: formData.get('totalSessions'),
    sessionMinutes: formData.get('sessionMinutes') || '60',
    defaultFee: formData.get('defaultFee'),
  })
}

function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {}
  for (const issue of error.issues) {
    const f = issue.path[0]
    if (typeof f === 'string' && !out[f]) out[f] = issue.message
  }
  return out
}

function translateDbError(code: string | undefined, message: string): string {
  if (code === '23505' && message.includes('courses_code_unique')) {
    return 'Bu kod başka bir programda kullanılıyor.'
  }
  if (code === '42501' || code === 'PGRST301') return 'Bu işlem için yetkiniz yok.'
  return 'İşlem tamamlanamadı. Lütfen tekrar deneyin.'
}

/** Kapalı özelliklerin kolonları yazılmaz; gizli veri korunur. */
function toRow(context: TenantContext, data: z.infer<typeof schema>) {
  return ozellikKolonlari(context, {
    subject_id: data.subjectId,
    name: data.name,
    code: data.code,
    level: data.level,
    description: data.description,
    duration_weeks: data.durationWeeks,
    total_sessions: data.totalSessions,
    session_minutes: data.sessionMinutes,
    default_fee: data.defaultFee,
  }, {
    'academics.subjects': ['subject_id'],
    'academics.course_fee': ['default_fee'],
  })
}

export async function programEkle(
  tenantSlug: string,
  _prev: ProgramFormState,
  formData: FormData,
): Promise<ProgramFormState> {
  const parsed = parse(formData)
  if (!parsed.success) {
    return { error: 'Formu kontrol edin.', fieldErrors: fieldErrors(parsed.error) }
  }

  const context = await requireModuleContext(tenantSlug, 'academics')
  const supabase = await createClient()

  const { error } = await supabase
    .from('courses')
    .insert({ tenant_id: context.tenant.id, ...toRow(context, parsed.data) })
  if (error) return { error: translateDbError(error.code, error.message) }

  revalidatePath(`/${tenantSlug}/programlar`)
  return { success: true }
}

export async function programGuncelle(
  tenantSlug: string,
  programId: string,
  _prev: ProgramFormState,
  formData: FormData,
): Promise<ProgramFormState> {
  const parsed = parse(formData)
  if (!parsed.success) {
    return { error: 'Formu kontrol edin.', fieldErrors: fieldErrors(parsed.error) }
  }

  const context = await requireModuleContext(tenantSlug, 'academics')
  const supabase = await createClient()

  const { error } = await supabase
    .from('courses')
    .update(toRow(context, parsed.data))
    .eq('id', programId)
    .eq('tenant_id', context.tenant.id)
  if (error) return { error: translateDbError(error.code, error.message) }

  revalidatePath(`/${tenantSlug}/programlar`)
  return { success: true }
}

export async function programPasiflestir(
  tenantSlug: string,
  programId: string,
): Promise<ProgramFormState> {
  const context = await requireModuleContext(tenantSlug, 'academics')
  const supabase = await createClient()
  const { error } = await supabase
    .from('courses')
    .update({ is_active: false })
    .eq('id', programId)
    .eq('tenant_id', context.tenant.id)
  if (error) return { error: translateDbError(error.code, error.message) }

  revalidatePath(`/${tenantSlug}/programlar`)
  return { success: true }
}
