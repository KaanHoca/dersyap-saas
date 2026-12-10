'use server'

import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

import { DAVET_CEREZI, DAVET_YOLU } from '@/lib/davet'

import { createClient } from '@/lib/supabase/server'

/**
 * E-posta bağlantısındaki tek kullanımlık anahtarı doğrular.
 *
 * Yalnız şablonlarımızın gönderdiği iki tür kabul edilir ve gidilecek yer
 * sabittir (bağlantıdan yönlendirme adresi alınmaz).
 */
const HEDEFLER = {
  email: { basari: '/kurum-olustur', hata: '/giris?hata=dogrulama' },
  recovery: { basari: '/sifre-sifirla', hata: '/sifremi-unuttum?hata=baglanti' },
} as const

export async function baglantiyiDogrula(formData: FormData): Promise<void> {
  const tokenHash = formData.get('token_hash')
  const tur = formData.get('type')
  if (typeof tokenHash !== 'string' || !tokenHash || (tur !== 'email' && tur !== 'recovery')) {
    redirect('/giris?hata=eksik-kod')
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.verifyOtp({ type: tur, token_hash: tokenHash })
  if (error) redirect(HEDEFLER[tur].hata)

  revalidatePath('/', 'layout')
  // Davet bağlantısıyla kayıt olunduysa (kayıtta çereze yazılır) davete dön.
  if (tur === 'email') {
    const jar = await cookies()
    const davet = jar.get(DAVET_CEREZI)?.value
    if (davet && DAVET_YOLU.test(davet)) {
      jar.delete(DAVET_CEREZI)
      redirect(davet)
    }
  }
  redirect(HEDEFLER[tur].basari)
}
