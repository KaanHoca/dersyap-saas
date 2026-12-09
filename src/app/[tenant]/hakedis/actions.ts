'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { hasPermission, requireModuleContext } from '@/lib/auth/tenant-context'
import { hasFeature } from '@/lib/modules/features'
import { createClient } from '@/lib/supabase/server'

const schema = z.object({
  id: z.uuid().nullable(),
  staffId: z.uuid(),
  rateType: z.enum(['per_session', 'hourly', 'monthly']),
  amount: z.coerce.number().min(0, 'Tutar negatif olamaz.').max(9_999_999),
  subjectId: z.uuid().nullable(),
  sessionMinutes: z.number().int().min(5, 'Süre en az 5 dakika olmalı.').max(600, 'Süre en fazla 600 dakika olabilir.').nullable(),
  effectiveFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Geçerlilik tarihi geçersiz.'),
})

export type OranGirdisi = {
  id: string | null
  staffId: string
  rateType: string
  amount: number
  subjectId: string | null
  sessionMinutes: number | null
  effectiveFrom: string
}

type Sonuc = { error?: string; success?: boolean }

function hataMesaji(code: string | undefined, varsayilan: string): string {
  if (code === '42501' || code === 'PGRST301') return 'Bu işlem için yetkiniz yok.'
  if (code === '23505') return 'Bu personel için aynı branş, süre ve türde bir oran zaten var.'
  return varsayilan
}

/** Bir personelin oranını ekler (id yok) ya da günceller (id var). */
export async function oranKaydet(tenantSlug: string, girdi: OranGirdisi): Promise<Sonuc> {
  const parsed = schema.safeParse(girdi)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Geçersiz değer.' }

  const context = await requireModuleContext(tenantSlug, 'payroll')
  if (!hasPermission(context, 'payroll.rate.manage')) return { error: 'Bu işlem için yetkiniz yok.' }
  // Saatlik/aylık ücret ayrı bir özellik; kapalıyken yalnızca ders başı kabul edilir.
  if (parsed.data.rateType !== 'per_session' && !hasFeature(context, 'payroll.rate_types')) {
    return { error: 'Bu kurumda yalnızca ders başı ücret tanımlanabilir.' }
  }
  // Branş/süre kuralları kapalıysa yalnızca genel oran yazılır.
  const kurallar = hasFeature(context, 'payroll.rate_rules')
  const subjectId = kurallar ? parsed.data.subjectId : null
  const sessionMinutes = kurallar ? parsed.data.sessionMinutes : null

  const supabase = await createClient()

  // staff_id FK'si kiracıyı kapsamaz; personelin bu kuruma ait olduğunu doğrula.
  const { data: personel } = await supabase
    .from('staff')
    .select('id')
    .eq('id', parsed.data.staffId)
    .eq('tenant_id', context.tenant.id)
    .is('deleted_at', null)
    .maybeSingle()
  if (!personel) return { error: 'Personel bulunamadı.' }

  if (subjectId) {
    const { data: brans } = await supabase
      .from('subjects')
      .select('id')
      .eq('id', subjectId)
      .eq('tenant_id', context.tenant.id)
      .maybeSingle()
    if (!brans) return { error: 'Branş bulunamadı.' }
  }

  const alanlar = {
    rate_type: parsed.data.rateType,
    amount: parsed.data.amount,
    subject_id: subjectId,
    session_minutes: sessionMinutes,
    effective_from: parsed.data.effectiveFrom,
  }

  if (parsed.data.id) {
    const { error } = await supabase
      .from('payroll_rates')
      .update(alanlar)
      .eq('id', parsed.data.id)
      .eq('staff_id', parsed.data.staffId)
      .eq('tenant_id', context.tenant.id)
    if (error) return { error: hataMesaji(error.code, 'Ücret oranı kaydedilemedi.') }
  } else {
    const { error } = await supabase.from('payroll_rates').insert({
      tenant_id: context.tenant.id,
      staff_id: parsed.data.staffId,
      ...alanlar,
    })
    if (error) return { error: hataMesaji(error.code, 'Ücret oranı kaydedilemedi.') }
  }
  revalidatePath(`/${tenantSlug}/hakedis`)
  return { success: true }
}

export async function oranSil(tenantSlug: string, id: string): Promise<Sonuc> {
  if (!z.uuid().safeParse(id).success) return { error: 'Geçersiz değer.' }
  const context = await requireModuleContext(tenantSlug, 'payroll')
  if (!hasPermission(context, 'payroll.rate.manage')) return { error: 'Bu işlem için yetkiniz yok.' }
  const supabase = await createClient()
  const { error } = await supabase
    .from('payroll_rates')
    .delete()
    .eq('id', id)
    .eq('tenant_id', context.tenant.id)
  if (error) return { error: hataMesaji(error.code, 'Ücret oranı silinemedi.') }
  revalidatePath(`/${tenantSlug}/hakedis`)
  return { success: true }
}
