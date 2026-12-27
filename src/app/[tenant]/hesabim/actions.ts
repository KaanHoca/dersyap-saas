'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { createClient as createJsClient } from '@supabase/supabase-js'

import { requireTenantContext } from '@/lib/auth/tenant-context'
import { env } from '@/lib/env'
import { normalizePhone } from '@/lib/format'
import { sifreKurali } from '@/lib/sifre-kurali'
import type { Database } from '@/lib/supabase/database.types'
import { createClient } from '@/lib/supabase/server'

type Sonuc = { error?: string; success?: boolean }

const profilSchema = z.object({
  firstName: z.string().trim().min(2, 'Adınızı girin.').max(60),
  lastName: z.string().trim().min(2, 'Soyadınızı girin.').max(60),
  phone: z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? null : v), z.string().trim().max(30).nullable()),
})

/** Ad, soyad ve telefon (yalnız kendi profili; RLS: profiles_update_own). */
export async function profilGuncelle(
  tenantSlug: string,
  girdi: { firstName: string; lastName: string; phone: string },
): Promise<Sonuc> {
  await requireTenantContext(tenantSlug)
  const p = profilSchema.safeParse(girdi)
  if (!p.success) return { error: p.error.issues[0]?.message ?? 'Bilgileri kontrol edin.' }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Oturumunuz kapanmış; yeniden giriş yapın.' }

  const { error } = await supabase
    .from('profiles')
    .update({
      first_name: p.data.firstName,
      last_name: p.data.lastName,
      phone: p.data.phone ? normalizePhone(p.data.phone) : null,
    })
    .eq('id', user.id)
  if (error) return { error: 'Bilgiler kaydedilemedi.' }

  revalidatePath(`/${tenantSlug}`, 'layout')
  return { success: true }
}

const sifreSchema = z
  .object({ mevcut: z.string().min(1, 'Mevcut şifrenizi girin.'), yeni: sifreKurali, tekrar: z.string() })
  .refine((d) => d.yeni === d.tekrar, { message: 'Yeni şifreler aynı değil.' })
  .refine((d) => d.yeni !== d.mevcut, { message: 'Yeni şifre eskisiyle aynı olamaz.' })

/** Şifre değiştirme: önce mevcut şifre doğrulanır. */
export async function sifreDegistir(
  tenantSlug: string,
  girdi: { mevcut: string; yeni: string; tekrar: string },
): Promise<Sonuc> {
  await requireTenantContext(tenantSlug)
  const p = sifreSchema.safeParse(girdi)
  if (!p.success) return { error: p.error.issues[0]?.message ?? 'Şifreyi kontrol edin.' }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user?.email) return { error: 'Oturumunuz kapanmış; yeniden giriş yapın.' }

  const { error: girisHatasi } = await supabase.auth.signInWithPassword({ email: user.email, password: p.data.mevcut })
  if (girisHatasi) return { error: 'Mevcut şifre yanlış.' }

  const { error } = await supabase.auth.updateUser({ password: p.data.yeni })
  if (error) {
    if (error.message.toLowerCase().includes('different from the old')) return { error: 'Yeni şifre eskisiyle aynı olamaz.' }
    return { error: 'Şifre değiştirilemedi. Biraz sonra yeniden deneyin.' }
  }
  return { success: true }
}

/**
 * Hesabı kalıcı olarak siler (delete_my_account): tek sahibi olunan kurumlar
 * tüm verisiyle birlikte gider. Onay: hesabın e-posta adresi + mevcut şifre
 * (açık unutulmuş bir oturumdan kurum silinemesin).
 */
export async function hesabiSil(tenantSlug: string, girdi: { email: string; sifre: string }): Promise<Sonuc> {
  await requireTenantContext(tenantSlug)
  const p = z
    .object({
      email: z.string().trim().min(3, 'E-posta adresinizi yazın.').max(320),
      sifre: z.string().min(1, 'Şifrenizi girin.'),
    })
    .safeParse(girdi)
  if (!p.success) return { error: p.error.issues[0]?.message ?? 'Bilgileri kontrol edin.' }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user?.email) return { error: 'Oturumunuz kapanmış; yeniden giriş yapın.' }
  if (p.data.email.toLowerCase() !== user.email.toLowerCase()) return { error: 'E-posta adresi hesabınızla eşleşmiyor.' }
  const { data: giris, error: girisHatasi } = await supabase.auth.signInWithPassword({ email: user.email, password: p.data.sifre })
  if (girisHatasi || !giris.session) return { error: 'Şifre yanlış.' }

  // delete_my_account son 5 dakikada şifreyle giriş ister (JWT amr): çağrıyı
  // az önce alınan oturumun belirteciyle yap, çerezdeki eski belirteçle değil.
  const taze = createJsClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${giris.session.access_token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { error } = await taze.rpc('delete_my_account', { p_email: p.data.email })
  if (error) {
    if (['22023', 'P0001', '42501'].includes(error.code)) return { error: error.message }
    return { error: 'Hesap silinemedi. Biraz sonra yeniden deneyin.' }
  }

  // Kullanıcı artık yok: sunucuya gitmeden yalnız tarayıcıdaki oturum çerezlerini temizle.
  await supabase.auth.signOut({ scope: 'local' })
  revalidatePath('/', 'layout')
  redirect('/')
}
