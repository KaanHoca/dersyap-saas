'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { hasPermission, requireModuleContext } from '@/lib/auth/tenant-context'
import { createClient } from '@/lib/supabase/server'

const schema = z.object({
  name: z.string().trim().min(2, 'Ad gerekli.').max(120),
  from: z.iso.date({ message: 'Tarih gerekli.' }),
  until: z.preprocess((v) => (v === '' ? null : v), z.iso.date().nullable()),
  recurring: z.boolean(),
})

/** Kurum tatili ekler; tarih aralığı verilirse her gün için bir satır. */
export async function tatilEkle(
  tenantSlug: string,
  input: { name: string; from: string; until: string; recurring: boolean },
): Promise<{ error?: string; success?: boolean }> {
  const context = await requireModuleContext(tenantSlug, 'scheduling')
  if (!hasPermission(context, 'scheduling.session.manage')) return { error: 'Bu işlem için yetkiniz yok.' }
  const p = schema.safeParse(input)
  if (!p.success) return { error: p.error.issues[0]?.message ?? 'Formu kontrol edin.' }
  const until = p.data.until ?? p.data.from
  if (until < p.data.from) return { error: 'Bitiş başlangıçtan önce olamaz.' }

  const days: string[] = []
  const d = new Date(`${p.data.from}T00:00:00Z`)
  const end = new Date(`${until}T00:00:00Z`)
  while (d <= end && days.length < 60) {
    days.push(d.toISOString().slice(0, 10))
    d.setUTCDate(d.getUTCDate() + 1)
  }
  if (days.length >= 60 && d <= end) return { error: 'En fazla 60 günlük aralık eklenebilir.' }

  const supabase = await createClient()
  const { error } = await supabase.from('holidays').insert(
    days.map((day) => ({
      tenant_id: context.tenant.id,
      name: p.data.name,
      holiday_date: day,
      is_recurring: p.data.recurring && days.length === 1,
    })),
  )
  if (error) {
    if (error.code === '42501') return { error: 'Bu işlem için yetkiniz yok.' }
    return { error: 'Tatil eklenemedi.' }
  }
  revalidatePath(`/${tenantSlug}/takvim/tatiller`)
  return { success: true }
}

export async function tatilSil(tenantSlug: string, id: string): Promise<{ error?: string; success?: boolean }> {
  const context = await requireModuleContext(tenantSlug, 'scheduling')
  if (!hasPermission(context, 'scheduling.session.manage')) return { error: 'Bu işlem için yetkiniz yok.' }
  const supabase = await createClient()
  const { error } = await supabase.from('holidays').delete().eq('id', id).eq('tenant_id', context.tenant.id)
  if (error) return { error: 'Tatil silinemedi.' }
  revalidatePath(`/${tenantSlug}/takvim/tatiller`)
  return { success: true }
}

/**
 * Resmî tatilde kurumun durumu: kapali=true öntanımlı (ders yok),
 * kapali=false kurum o gün çalışır (holiday_opt_outs satırı).
 */
export async function resmiTatilAyarla(
  tenantSlug: string,
  holidayId: string,
  kapali: boolean,
): Promise<{ error?: string; success?: boolean }> {
  const context = await requireModuleContext(tenantSlug, 'scheduling')
  if (!hasPermission(context, 'scheduling.session.manage')) return { error: 'Bu işlem için yetkiniz yok.' }
  if (!z.uuid().safeParse(holidayId).success) return { error: 'Geçersiz tatil.' }

  const supabase = await createClient()
  const { error } = kapali
    ? await supabase.from('holiday_opt_outs').delete().eq('tenant_id', context.tenant.id).eq('holiday_id', holidayId)
    : await supabase.from('holiday_opt_outs').upsert(
        { tenant_id: context.tenant.id, holiday_id: holidayId },
        { onConflict: 'tenant_id,holiday_id', ignoreDuplicates: true },
      )
  if (error) {
    if (error.code === '42501') return { error: 'Bu işlem için yetkiniz yok.' }
    return { error: 'Kaydedilemedi.' }
  }
  revalidatePath(`/${tenantSlug}/takvim/tatiller`)
  revalidatePath(`/${tenantSlug}/cizelge`)
  return { success: true }
}
