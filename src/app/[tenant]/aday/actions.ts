'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { hasPermission, requireModuleContext } from '@/lib/auth/tenant-context'
import { normalizePhone } from '@/lib/format'
import { createClient } from '@/lib/supabase/server'
import { moduleSetting } from '@/lib/modules/settings'

export type AdayFormState = {
  error?: string
  fieldErrors?: Record<string, string>
  success?: boolean
}

const bosNull = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? null : v)

const schema = z.object({
  fullName: z.string().trim().min(2, 'Ad soyad en az 2 karakter olmalı.').max(120),
  phone: z.preprocess(bosNull, z.string().trim().max(20).nullable()),
  email: z.preprocess(bosNull, z.email({ message: 'Geçerli e-posta girin.' }).nullable()),
  source: z.preprocess(bosNull, z.string().trim().max(80).nullable()),
  interestedProgram: z.preprocess(bosNull, z.string().trim().max(120).nullable()),
  assignedTo: z.preprocess((v) => (typeof v === 'string' && (v.trim() === '' || v === 'none') ? null : v), z.uuid().nullable()),
  nextActionAt: z.preprocess(bosNull, z.iso.date().nullable()),
  notes: z.preprocess(bosNull, z.string().trim().max(1000).nullable()),
})

function parse(fd: FormData) {
  return schema.safeParse({
    fullName: fd.get('fullName'),
    phone: fd.get('phone'),
    email: fd.get('email'),
    source: fd.get('source'),
    interestedProgram: fd.get('interestedProgram'),
    assignedTo: fd.get('assignedTo'),
    nextActionAt: fd.get('nextActionAt'),
    notes: fd.get('notes'),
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
    full_name: d.fullName,
    phone: normalizePhone(d.phone),
    email: d.email,
    source: d.source,
    interested_program: d.interestedProgram,
    assigned_to: d.assignedTo,
    next_action_at: d.nextActionAt,
    notes: d.notes,
  }
}

export async function adayEkle(
  tenantSlug: string,
  _p: AdayFormState,
  fd: FormData,
): Promise<AdayFormState> {
  const parsed = parse(fd)
  if (!parsed.success) return { error: 'Formu kontrol edin.', fieldErrors: fieldErrors(parsed.error) }

  const context = await requireModuleContext(tenantSlug, 'crm')
  if (!hasPermission(context, 'crm.lead.manage')) return { error: 'Bu işlem için yetkiniz yok.' }

  if (moduleSetting<boolean>(context, 'crm', 'require_phone') && !parsed.data.phone) {
    return { error: 'Telefon zorunlu.', fieldErrors: { phone: 'Telefon alanı zorunlu.' } }
  }

  const supabase = await createClient()

  const { error } = await supabase.from('leads').insert({
    tenant_id: context.tenant.id,
    branch_id: context.membership.branch_id,
    ...toRow(parsed.data),
  })
  if (error) {
    if (error.code === '42501' || error.code === 'PGRST301') return { error: 'Bu işlem için yetkiniz yok.' }
    return { error: 'Aday eklenemedi.' }
  }
  revalidatePath(`/${tenantSlug}/aday`)
  return { success: true }
}

export async function adayGuncelle(
  tenantSlug: string,
  adayId: string,
  _p: AdayFormState,
  fd: FormData,
): Promise<AdayFormState> {
  const parsed = parse(fd)
  if (!parsed.success) return { error: 'Formu kontrol edin.', fieldErrors: fieldErrors(parsed.error) }

  const context = await requireModuleContext(tenantSlug, 'crm')
  if (!hasPermission(context, 'crm.lead.manage')) return { error: 'Bu işlem için yetkiniz yok.' }

  if (moduleSetting<boolean>(context, 'crm', 'require_phone') && !parsed.data.phone) {
    return { error: 'Telefon zorunlu.', fieldErrors: { phone: 'Telefon alanı zorunlu.' } }
  }

  const supabase = await createClient()

  const { error } = await supabase
    .from('leads')
    .update(toRow(parsed.data))
    .eq('id', adayId)
    .eq('tenant_id', context.tenant.id)
  if (error) return { error: 'Aday güncellenemedi.' }
  revalidatePath(`/${tenantSlug}/aday`)
  revalidatePath(`/${tenantSlug}/aday/${adayId}`)
  return { success: true }
}

export async function adayDurumGuncelle(
  tenantSlug: string,
  adayId: string,
  status: string,
): Promise<{ error?: string; success?: boolean }> {
  const context = await requireModuleContext(tenantSlug, 'crm')
  if (!hasPermission(context, 'crm.lead.manage')) return { error: 'Bu işlem için yetkiniz yok.' }
  const supabase = await createClient()

  const { error } = await supabase
    .from('leads')
    .update({ status })
    .eq('id', adayId)
    .eq('tenant_id', context.tenant.id)
  if (error) return { error: 'Durum güncellenemedi.' }
  revalidatePath(`/${tenantSlug}/aday`)
  revalidatePath(`/${tenantSlug}/aday/${adayId}`)
  return { success: true }
}

export async function adaySil(
  tenantSlug: string,
  adayId: string,
): Promise<{ error?: string; success?: boolean }> {
  const context = await requireModuleContext(tenantSlug, 'crm')
  if (!hasPermission(context, 'crm.lead.manage')) return { error: 'Bu işlem için yetkiniz yok.' }
  const supabase = await createClient()

  const { error } = await supabase
    .from('leads')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', adayId)
    .eq('tenant_id', context.tenant.id)
  if (error) return { error: 'Aday arşivlenemedi.' }
  revalidatePath(`/${tenantSlug}/aday`)
  return { success: true }
}

/** Kazanılan adayı öğrenci kaydına dönüştürür. */
export async function adayDonustur(
  tenantSlug: string,
  adayId: string,
): Promise<{ error?: string; success?: boolean; studentId?: string }> {
  const context = await requireModuleContext(tenantSlug, 'crm')
  if (!hasPermission(context, 'crm.lead.convert')) return { error: 'Bu işlem için yetkiniz yok.' }
  const supabase = await createClient()

  const { data: lead } = await supabase
    .from('leads')
    .select('*')
    .eq('id', adayId)
    .eq('tenant_id', context.tenant.id)
    .is('deleted_at', null)
    .single()
  if (!lead) return { error: 'Aday bulunamadı.' }
  if (lead.converted_student_id) return { error: 'Bu aday zaten öğrenciye dönüştürülmüş.' }

  // Ad soyadı ayır: son kelime soyad, kalanı ad.
  const parcalar = lead.full_name.trim().split(/\s+/)
  const lastName = parcalar.length > 1 ? parcalar.pop()! : '-'
  const firstName = parcalar.join(' ') || lead.full_name

  const { data: student, error: insErr } = await supabase
    .from('students')
    .insert({
      tenant_id: context.tenant.id,
      branch_id: lead.branch_id,
      first_name: firstName,
      last_name: lastName,
      phone: lead.phone,
      email: lead.email,
      source: lead.source,
      status: 'active',
      notes: lead.notes,
    })
    .select('id')
    .single()
  if (insErr || !student) return { error: 'Öğrenci kaydı oluşturulamadı.' }

  await supabase
    .from('leads')
    .update({ status: 'won', converted_student_id: student.id })
    .eq('id', adayId)
    .eq('tenant_id', context.tenant.id)

  revalidatePath(`/${tenantSlug}/aday`)
  revalidatePath(`/${tenantSlug}/ogrenciler`)
  return { success: true, studentId: student.id }
}
