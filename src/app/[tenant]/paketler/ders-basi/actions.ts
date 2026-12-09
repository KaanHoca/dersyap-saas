'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { hasPermission, requireFeature, requireModuleContext } from '@/lib/auth/tenant-context'
import { createClient } from '@/lib/supabase/server'

export type FaturaSonucu = {
  student_id: string
  student_name: string
  lesson_count: number
  amount: number
  contract_id: string
}

const schema = z.object({
  bas: z.iso.date({ message: 'Başlangıç tarihi geçersiz.' }),
  bit: z.iso.date({ message: 'Bitiş tarihi geçersiz.' }),
  vade: z.iso.date({ message: 'Vade tarihi gerekli.' }),
  ogrenciler: z.array(z.uuid()).min(1, 'En az bir öğrenci seçin.').max(2000),
})

export async function dersleriFaturala(
  tenantSlug: string,
  bas: string,
  bit: string,
  vade: string,
  ogrenciler: string[],
): Promise<{ error?: string; sonuc?: FaturaSonucu[] }> {
  const parsed = schema.safeParse({ bas, bit, vade, ogrenciler })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Formu kontrol edin.' }
  if (parsed.data.bas > parsed.data.bit) return { error: 'Başlangıç tarihi bitişten sonra olamaz.' }

  const context = await requireModuleContext(tenantSlug, 'lesson_packages')
  requireFeature(context, 'lesson_packages.pay_per_lesson')
  if (!hasPermission(context, 'lesson_packages.billing.manage') || !hasPermission(context, 'finance.contract.manage')) {
    return { error: 'Bu işlem için yetkiniz yok.' }
  }

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('bill_lessons', {
    p_tenant_id: context.tenant.id,
    p_from: parsed.data.bas,
    p_to: parsed.data.bit,
    p_due_date: parsed.data.vade,
    p_student_ids: parsed.data.ogrenciler,
  })
  if (error) {
    if (error.code === '42501' || error.code === 'PGRST301') return { error: 'Bu işlem için yetkiniz yok.' }
    if (error.code === 'P0001' || error.code === '22023') return { error: error.message }
    return { error: 'Sözleşmeler oluşturulamadı.' }
  }
  revalidatePath(`/${tenantSlug}/paketler/ders-basi`)
  revalidatePath(`/${tenantSlug}/sozlesmeler`)
  return { sonuc: data ?? [] }
}
