'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'

import { createClient } from '@/lib/supabase/server'

export type KurumOlusturState = {
  error?: string
}

const schema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Kurum adı en az 2 karakter olmalı.')
    .max(120, 'Kurum adı çok uzun.'),
  tenantType: z.string().min(1, 'Kurum tipini seçin.'),
  branchName: z.string().trim().max(120).optional(),
})

export async function kurumOlustur(
  _prevState: KurumOlusturState,
  formData: FormData,
): Promise<KurumOlusturState> {
  const parsed = schema.safeParse({
    name: formData.get('name'),
    tenantType: formData.get('tenantType'),
    branchName: formData.get('branchName') || undefined,
  })

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Bilgileri kontrol edin.' }
  }

  const supabase = await createClient()

  /*
   * Kurum kaydı, modüller, roller, izinler, varsayılan şube ve sahibin üyeliği
   * tek bir veritabanı işleminde oluşturuluyor. Herhangi biri başarısız olursa
   * hiçbiri yazılmaz; yarım kurulmuş kurum kalmaz.
   */
  // p_slug geçilmiyor: veritabanı kurum adından türetip benzersizliği ve
  // rezerve adresleri kendisi kontrol ediyor.
  const { data, error } = await supabase.rpc('create_tenant', {
    p_name: parsed.data.name,
    p_tenant_type: parsed.data.tenantType,
    p_branch_name: parsed.data.branchName,
  })

  if (error) {
    console.error('Kurum oluşturulamadı:', error.message)
    return { error: 'Kurum oluşturulamadı. Lütfen tekrar deneyin.' }
  }

  if (!data?.slug) {
    return { error: 'Kurum oluşturuldu ancak adrese ulaşılamadı. Panele dönün.' }
  }

  revalidatePath('/', 'layout')
  // Kurum açıldı: ihtiyaçlar ve ilk veriler için kurulum sihirbazına.
  redirect(`/kurulum/${data.slug}`)
}
