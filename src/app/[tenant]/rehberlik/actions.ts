'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { hasPermission, requireModuleContext } from '@/lib/auth/tenant-context'
import type { TenantContext } from '@/lib/auth/types'
import { ozellikKolonlari } from '@/lib/modules/features'
import { createClient } from '@/lib/supabase/server'

export type RehberlikFormState = {
  error?: string
  fieldErrors?: Record<string, string>
  success?: boolean
}

const noneNull = (v: unknown) => (typeof v === 'string' && (v.trim() === '' || v === 'none') ? null : v)
const emptyNull = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? null : v)

const schema = z.object({
  studentId: z.uuid('Öğrenci seçin.'),
  sessionDate: z.iso.date(),
  sessionType: z.enum(['student', 'parent', 'survey', 'observation', 'other']),
  topic: z.preprocess(emptyNull, z.string().trim().max(160).nullable()),
  notes: z.preprocess(emptyNull, z.string().trim().max(4000).nullable()),
  counselorId: z.preprocess(noneNull, z.uuid().nullable()),
})

function parse(fd: FormData) {
  return schema.safeParse({
    studentId: fd.get('studentId'),
    sessionDate: fd.get('sessionDate'),
    sessionType: fd.get('sessionType') ?? 'student',
    topic: fd.get('topic'),
    notes: fd.get('notes'),
    counselorId: fd.get('counselorId'),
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

/** Kapalı özelliklerin kolonları yazılmaz; gizli veri korunur. */
function toRow(context: TenantContext, d: z.infer<typeof schema>) {
  return ozellikKolonlari(context, {
    student_id: d.studentId,
    session_date: d.sessionDate,
    session_type: d.sessionType,
    topic: d.topic,
    notes: d.notes,
    counselor_id: d.counselorId,
  }, {
    'guidance.counselor': ['counselor_id'],
  })
}

export async function gorusmeEkle(tenantSlug: string, _p: RehberlikFormState, fd: FormData): Promise<RehberlikFormState> {
  const parsed = parse(fd)
  if (!parsed.success) return { error: 'Formu kontrol edin.', fieldErrors: fieldErrors(parsed.error) }
  const context = await requireModuleContext(tenantSlug, 'guidance')
  if (!hasPermission(context, 'guidance.session.manage')) return { error: 'Bu işlem için yetkiniz yok.' }
  const supabase = await createClient()
  const { error } = await supabase.from('guidance_sessions').insert({
    tenant_id: context.tenant.id,
    branch_id: context.membership.branch_id,
    ...toRow(context, parsed.data),
  })
  if (error) {
    if (error.code === '42501' || error.code === 'PGRST301') return { error: 'Bu işlem için yetkiniz yok.' }
    return { error: 'Görüşme kaydedilemedi.' }
  }
  revalidatePath(`/${tenantSlug}/rehberlik`)
  return { success: true }
}

export async function gorusmeGuncelle(tenantSlug: string, gorusmeId: string, _p: RehberlikFormState, fd: FormData): Promise<RehberlikFormState> {
  const parsed = parse(fd)
  if (!parsed.success) return { error: 'Formu kontrol edin.', fieldErrors: fieldErrors(parsed.error) }
  const context = await requireModuleContext(tenantSlug, 'guidance')
  if (!hasPermission(context, 'guidance.session.manage')) return { error: 'Bu işlem için yetkiniz yok.' }
  const supabase = await createClient()
  const { error } = await supabase
    .from('guidance_sessions')
    .update(toRow(context, parsed.data))
    .eq('id', gorusmeId)
    .eq('tenant_id', context.tenant.id)
  if (error) return { error: 'Görüşme güncellenemedi.' }
  revalidatePath(`/${tenantSlug}/rehberlik`)
  return { success: true }
}

export async function gorusmeSil(tenantSlug: string, gorusmeId: string): Promise<{ error?: string; success?: boolean }> {
  const context = await requireModuleContext(tenantSlug, 'guidance')
  if (!hasPermission(context, 'guidance.session.manage')) return { error: 'Bu işlem için yetkiniz yok.' }
  const supabase = await createClient()
  const { error } = await supabase
    .from('guidance_sessions')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', gorusmeId)
    .eq('tenant_id', context.tenant.id)
  if (error) return { error: 'Görüşme silinemedi.' }
  revalidatePath(`/${tenantSlug}/rehberlik`)
  return { success: true }
}
