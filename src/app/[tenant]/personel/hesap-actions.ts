'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { hasPermission, requireModuleContext } from '@/lib/auth/tenant-context'
import { env } from '@/lib/env'
import { createClient } from '@/lib/supabase/server'

type DbError = { code?: string; message?: string } | null
function dbHata(error: DbError, fallback: string): string {
  if (error?.code === '42501') return 'Bu işlem için yetkiniz yok.'
  if ((error?.code === '22023' || error?.code === 'P0001') && error.message) return error.message
  console.error(fallback, error)
  return fallback
}

async function baglam(tenantSlug: string) {
  const context = await requireModuleContext(tenantSlug, 'hr')
  return hasPermission(context, 'core.member.manage') ? context : null
}

/** Personel için davet bağlantısı oluşturur; bağlantı yalnız bu yanıtta görünür. */
export async function davetOlustur(
  tenantSlug: string,
  staffId: string,
  input: { email: string; rol: string },
): Promise<{ error?: string; link?: string }> {
  const context = await baglam(tenantSlug)
  if (!context) return { error: 'Bu işlem için yetkiniz yok.' }
  const email = z.email().safeParse(input.email.trim().toLocaleLowerCase('tr-TR'))
  if (!email.success) return { error: 'Geçerli bir e-posta adresi girin.' }
  if (!/^[a-z_]{2,40}$/.test(input.rol)) return { error: 'Rol seçin.' }

  const supabase = await createClient()
  const { data: personel } = await supabase.from('staff').select('id')
    .eq('id', staffId).eq('tenant_id', context.tenant.id).is('deleted_at', null).maybeSingle()
  if (!personel) return { error: 'Personel bulunamadı.' }

  const { data, error } = await supabase.rpc('invite_staff', {
    p_staff_id: staffId, p_email: email.data, p_role_code: input.rol,
  })
  if (error || !data) return { error: dbHata(error, 'Davet oluşturulamadı.') }

  revalidatePath(`/${tenantSlug}/personel`)
  return { link: `${env.NEXT_PUBLIC_SITE_URL}/davet/${data}` }
}

export async function davetIptal(tenantSlug: string, staffId: string): Promise<{ error?: string }> {
  const context = await baglam(tenantSlug)
  if (!context) return { error: 'Bu işlem için yetkiniz yok.' }
  const supabase = await createClient()
  const { data: personel } = await supabase.from('staff').select('id')
    .eq('id', staffId).eq('tenant_id', context.tenant.id).maybeSingle()
  if (!personel) return { error: 'Personel bulunamadı.' }
  const { error } = await supabase.rpc('revoke_staff_invite', { p_staff_id: staffId })
  if (error) return { error: dbHata(error, 'Davet iptal edilemedi.') }
  revalidatePath(`/${tenantSlug}/personel`)
  return {}
}
