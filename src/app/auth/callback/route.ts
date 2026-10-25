import { NextResponse } from 'next/server'

import { createClient } from '@/lib/supabase/server'

/**
 * E-posta doğrulama ve şifre sıfırlama bağlantılarının döndüğü uç.
 * Supabase'in verdiği tek kullanımlık kodu oturuma çevirir.
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const rawNext = searchParams.get('next')

  /*
   * Açık yönlendirme koruması: `next` doğrudan kullanıcıdan geliyor.
   * "//kotu-site.com" tarayıcıda protokol-göreli mutlak adres olarak
   * yorumlanır ve kullanıcıyı dışarı taşır; bu yüzden tek eğik çizgiyle
   * başlayan yollar dışındaki her şey reddediliyor.
   */
  const next =
    rawNext &&
    rawNext.startsWith('/') &&
    !rawNext.startsWith('//') &&
    !rawNext.startsWith('/\\')
      ? rawNext
      : '/panel'

  if (!code) {
    return NextResponse.redirect(`${origin}/giris?hata=eksik-kod`)
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.exchangeCodeForSession(code)

  if (error) {
    return NextResponse.redirect(`${origin}/giris?hata=dogrulama`)
  }

  return NextResponse.redirect(`${origin}${next}`)
}
