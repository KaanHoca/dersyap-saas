'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { hasPermission, requireModuleContext } from '@/lib/auth/tenant-context'
import { hasFeature } from '@/lib/modules/features'
import { createClient } from '@/lib/supabase/server'

export type MusaitlikSonuc = { error?: string; success?: boolean }

const schema = z
  .object({
    dayOfWeek: z.coerce.number().int().min(1, 'Gün seçin.').max(7, 'Gün seçin.'),
    startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Başlangıç saati gerekli.'),
    endTime: z.string().regex(/^\d{2}:\d{2}$/, 'Bitiş saati gerekli.'),
  })
  .refine((d) => d.endTime > d.startTime, { message: 'Bitiş saati başlangıçtan sonra olmalı.', path: ['endTime'] })

async function baglam(tenantSlug: string) {
  const context = await requireModuleContext(tenantSlug, 'hr')
  if (!hasFeature(context, 'hr.availability')) return null
  if (!hasPermission(context, 'hr.staff.manage')) return null
  return context
}

export async function musaitlikEkle(
  tenantSlug: string,
  staffId: string,
  input: { dayOfWeek: string; startTime: string; endTime: string },
): Promise<MusaitlikSonuc> {
  const parsed = schema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Formu kontrol edin.' }
  const context = await baglam(tenantSlug)
  if (!context) return { error: 'Bu işlem için yetkiniz yok.' }

  const supabase = await createClient()
  const { error } = await supabase.from('staff_availability').insert({
    tenant_id: context.tenant.id,
    staff_id: staffId,
    day_of_week: parsed.data.dayOfWeek,
    start_time: parsed.data.startTime,
    end_time: parsed.data.endTime,
  })
  if (error) {
    if (error.code === '42501' || error.code === 'PGRST301') return { error: 'Bu işlem için yetkiniz yok.' }
    return { error: 'Müsaitlik eklenemedi.' }
  }
  revalidatePath(`/${tenantSlug}/personel`)
  return { success: true }
}

export async function musaitlikSil(
  tenantSlug: string,
  availabilityId: string,
): Promise<MusaitlikSonuc> {
  const context = await baglam(tenantSlug)
  if (!context) return { error: 'Bu işlem için yetkiniz yok.' }
  const supabase = await createClient()
  const { error } = await supabase
    .from('staff_availability')
    .delete()
    .eq('id', availabilityId)
    .eq('tenant_id', context.tenant.id)
  if (error) {
    if (error.code === '42501' || error.code === 'PGRST301') return { error: 'Bu işlem için yetkiniz yok.' }
    return { error: 'Müsaitlik silinemedi.' }
  }
  revalidatePath(`/${tenantSlug}/personel`)
  return { success: true }
}
