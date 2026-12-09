import type { EmailOtpType } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'

import { createClient } from '@/lib/supabase/server'

/**
 * E-posta bağlantılarının (kayıt doğrulama, şifre sıfırlama) döndüğü uç.
 *
 * Bağlantı www.dersyap.com'a gelir ve `token_hash` taşır (Supabase e-posta
 * şablonları: supabase/templates/). /auth/callback'teki PKCE kodundan farkı:
 * bağlantı kaydın yapıldığı tarayıcıda açılmasa da (ör. kayıt bilgisayarda,
 * e-posta telefonda) çalışır.
 */
const TURLER: EmailOtpType[] = ['signup', 'email', 'recovery', 'invite', 'email_change', 'magiclink']

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const tokenHash = searchParams.get('token_hash')
  const type = searchParams.get('type') as EmailOtpType | null
  const rawNext = searchParams.get('next')

  // Açık yönlendirme koruması: yalnız site içi mutlak yol.
  const next =
    rawNext && rawNext.startsWith('/') && !rawNext.startsWith('//') && !rawNext.startsWith('/\\')
      ? rawNext
      : type === 'recovery' ? '/sifre-sifirla' : '/panel'

  if (!tokenHash || !type || !TURLER.includes(type)) {
    return NextResponse.redirect(`${origin}/giris?hata=eksik-kod`)
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash })
  if (error) {
    return NextResponse.redirect(
      `${origin}${type === 'recovery' ? '/sifremi-unuttum?hata=baglanti' : '/giris?hata=dogrulama'}`,
    )
  }

  return NextResponse.redirect(`${origin}${next}`)
}
