'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { hasPermission, isModuleEnabled, requireModuleContext } from '@/lib/auth/tenant-context'
import type { TenantContext } from '@/lib/auth/types'
import { normalizePhone } from '@/lib/format'
import { LEAD_STATUS } from '@/lib/leads'
import { hasFeature, ozellikKolonlari } from '@/lib/modules/features'
import { moduleSetting } from '@/lib/modules/settings'
import { planLimitiAsildiMi } from '@/lib/plan-limits'
import { createClient } from '@/lib/supabase/server'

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

/** Kapalı özelliklerin kolonları yazılmaz; gizli veri korunur. */
function toRow(context: TenantContext, d: z.infer<typeof schema>) {
  return ozellikKolonlari(context, {
    full_name: d.fullName,
    phone: normalizePhone(d.phone),
    email: d.email,
    source: d.source,
    interested_program: d.interestedProgram,
    assigned_to: d.assignedTo,
    next_action_at: d.nextActionAt,
    notes: d.notes,
  }, {
    'crm.assignment': ['assigned_to'],
    'crm.follow_up': ['next_action_at'],
  })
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
    ...toRow(context, parsed.data),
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
    .update(toRow(context, parsed.data))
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
  if (!Object.hasOwn(LEAD_STATUS, status)) return { error: 'Geçersiz durum.' }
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
  if (!hasFeature(context, 'crm.conversion')) {
    return { error: 'Öğrenciye dönüştürme özelliği bu kurumda kapalı.' }
  }
  if (!isModuleEnabled(context, 'students')) {
    return { error: 'Öğrenciye dönüştürmek için Öğrenci modülü açık olmalı.' }
  }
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

  const limitMesaji = await planLimitiAsildiMi(supabase, context.tenant.id, 'students')
  if (limitMesaji) return { error: limitMesaji }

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
      status: 'active',
      notes: lead.notes,
      // Öğrencide "kayıt kaynağı" özelliği kapalıysa gizli alana yazılmaz.
      ...(hasFeature(context, 'students.source') ? { source: lead.source } : {}),
    })
    .select('id')
    .single()
  if (insErr || !student) return { error: 'Öğrenci kaydı oluşturulamadı.' }

  // Aday işaretlenemezse aynı aday ikinci kez dönüştürülebilirdi: yeni
  // öğrenciyi geri al ve hatayı bildir.
  const { error: updErr } = await supabase
    .from('leads')
    .update({ status: 'won', converted_student_id: student.id })
    .eq('id', adayId)
    .eq('tenant_id', context.tenant.id)
  if (updErr) {
    console.error('Aday dönüştürüldü olarak işaretlenemedi:', updErr.message)
    await supabase.from('students').delete().eq('id', student.id).eq('tenant_id', context.tenant.id)
    return { error: 'Dönüştürme tamamlanamadı. Lütfen tekrar deneyin.' }
  }

  revalidatePath(`/${tenantSlug}/aday`)
  revalidatePath(`/${tenantSlug}/ogrenciler`)
  return { success: true, studentId: student.id }
}
