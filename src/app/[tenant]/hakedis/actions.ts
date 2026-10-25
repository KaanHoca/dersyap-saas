'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { hasPermission, requireModuleContext } from '@/lib/auth/tenant-context'
import { hasFeature } from '@/lib/modules/features'
import { createClient } from '@/lib/supabase/server'

const schema = z.object({
  staffId: z.uuid(),
  rateType: z.enum(['per_session', 'hourly', 'monthly']),
  amount: z.coerce.number().min(0, 'Tutar negatif olamaz.').max(9_999_999),
})

export async function oranKaydet(
  tenantSlug: string,
  staffId: string,
  rateType: string,
  amount: number,
): Promise<{ error?: string; success?: boolean }> {
  const parsed = schema.safeParse({ staffId, rateType, amount })
  if (!parsed.success) return { error: 'Geçersiz değer.' }

  const context = await requireModuleContext(tenantSlug, 'payroll')
  if (!hasPermission(context, 'payroll.rate.manage')) return { error: 'Bu işlem için yetkiniz yok.' }
  // Saatlik/aylık ücret ayrı bir özellik; kapalıyken yalnızca ders başı kabul edilir.
  if (parsed.data.rateType !== 'per_session' && !hasFeature(context, 'payroll.rate_types')) {
    return { error: 'Bu kurumda yalnızca ders başı ücret tanımlanabilir.' }
  }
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

  const { error } = await supabase.from('payroll_rates').upsert(
    {
      tenant_id: context.tenant.id,
      staff_id: parsed.data.staffId,
      rate_type: parsed.data.rateType,
      amount: parsed.data.amount,
    },
    { onConflict: 'tenant_id,staff_id' },
  )
  if (error) {
    if (error.code === '42501' || error.code === 'PGRST301') return { error: 'Bu işlem için yetkiniz yok.' }
    return { error: 'Ücret oranı kaydedilemedi.' }
  }
  revalidatePath(`/${tenantSlug}/hakedis`)
  return { success: true }
}
