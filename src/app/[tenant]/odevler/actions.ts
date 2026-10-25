'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { hasPermission, requireModuleContext } from '@/lib/auth/tenant-context'
import type { TenantContext } from '@/lib/auth/types'
import { ozellikKolonlari } from '@/lib/modules/features'
import { createClient } from '@/lib/supabase/server'

export type OdevFormState = {
  error?: string
  fieldErrors?: Record<string, string>
  success?: boolean
}

const noneNull = (v: unknown) => (typeof v === 'string' && (v.trim() === '' || v === 'none') ? null : v)

const schema = z.object({
  title: z.string().trim().min(2, 'Başlık en az 2 karakter olmalı.').max(160),
  description: z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? null : v), z.string().trim().max(2000).nullable()),
  classGroupId: z.preprocess(noneNull, z.uuid().nullable()),
  subjectId: z.preprocess(noneNull, z.uuid().nullable()),
  assignedDate: z.iso.date(),
  dueDate: z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? null : v), z.iso.date().nullable()),
})

function parse(fd: FormData) {
  return schema.safeParse({
    title: fd.get('title'),
    description: fd.get('description'),
    classGroupId: fd.get('classGroupId'),
    subjectId: fd.get('subjectId'),
    assignedDate: fd.get('assignedDate'),
    dueDate: fd.get('dueDate'),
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
    title: d.title,
    description: d.description,
    class_group_id: d.classGroupId,
    subject_id: d.subjectId,
    assigned_date: d.assignedDate,
    due_date: d.dueDate,
  }, {
    'homework.subject_link': ['subject_id'],
  })
}

export async function odevEkle(tenantSlug: string, _p: OdevFormState, fd: FormData): Promise<OdevFormState> {
  const parsed = parse(fd)
  if (!parsed.success) return { error: 'Formu kontrol edin.', fieldErrors: fieldErrors(parsed.error) }
  const context = await requireModuleContext(tenantSlug, 'homework')
  if (!hasPermission(context, 'homework.assignment.manage')) return { error: 'Bu işlem için yetkiniz yok.' }
  const supabase = await createClient()
  const { error } = await supabase.from('assignments').insert({
    tenant_id: context.tenant.id,
    branch_id: context.membership.branch_id,
    ...toRow(context, parsed.data),
  })
  if (error) {
    if (error.code === '42501' || error.code === 'PGRST301') return { error: 'Bu işlem için yetkiniz yok.' }
    return { error: 'Ödev eklenemedi.' }
  }
  revalidatePath(`/${tenantSlug}/odevler`)
  return { success: true }
}

export async function odevGuncelle(tenantSlug: string, odevId: string, _p: OdevFormState, fd: FormData): Promise<OdevFormState> {
  const parsed = parse(fd)
  if (!parsed.success) return { error: 'Formu kontrol edin.', fieldErrors: fieldErrors(parsed.error) }
  const context = await requireModuleContext(tenantSlug, 'homework')
  if (!hasPermission(context, 'homework.assignment.manage')) return { error: 'Bu işlem için yetkiniz yok.' }
  const supabase = await createClient()
  const { error } = await supabase
    .from('assignments')
    .update(toRow(context, parsed.data))
    .eq('id', odevId)
    .eq('tenant_id', context.tenant.id)
  if (error) return { error: 'Ödev güncellenemedi.' }
  revalidatePath(`/${tenantSlug}/odevler`)
  return { success: true }
}

export async function odevSil(tenantSlug: string, odevId: string): Promise<{ error?: string; success?: boolean }> {
  const context = await requireModuleContext(tenantSlug, 'homework')
  if (!hasPermission(context, 'homework.assignment.manage')) return { error: 'Bu işlem için yetkiniz yok.' }
  const supabase = await createClient()
  const { error } = await supabase
    .from('assignments')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', odevId)
    .eq('tenant_id', context.tenant.id)
  if (error) return { error: 'Ödev silinemedi.' }
  revalidatePath(`/${tenantSlug}/odevler`)
  return { success: true }
}
