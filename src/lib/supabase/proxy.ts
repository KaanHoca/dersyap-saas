import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

import { env } from '@/lib/env'

/** Oturum açmamış kullanıcıya açık olan rotalar. */
const PUBLIC_ROUTES = [
  '/',
  '/giris',
  '/kayit',
  '/sifremi-unuttum',
  '/sifre-sifirla',
  '/davet',
  '/auth',
  '/kvkk',
  '/gizlilik',
  '/kosullar',
  '/fiyatlandirma',
  '/iletisim',
  // Zamanlanmış görev uçları; kendi gizli anahtarlarıyla korunur.
  '/api/zamanlanmis',
]

/** Oturum açmış kullanıcının görmemesi gereken rotalar. */
const AUTH_ONLY_ROUTES = ['/giris', '/kayit', '/sifremi-unuttum']

function isPublicRoute(pathname: string): boolean {
  return PUBLIC_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  )
}

/**
 * Her istekte oturum çerezlerini tazeler ve erişim kontrolü yapar.
 *
 * Kritik nokta: getClaims() çağrısı ile response arasına başka bir işlem
 * girmemeli. Supabase oturumu yenilediğinde yeni çerezleri hem isteğe hem
 * yanıta yazmak gerekiyor; aradaki bir erken dönüş, kullanıcının rastgele
 * oturumunun düşmesine yol açar.
 */
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value)
          }
          supabaseResponse = NextResponse.next({ request })
          for (const { name, value, options } of cookiesToSet) {
            supabaseResponse.cookies.set(name, value, options)
          }
        },
      },
    },
  )

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { pathname } = request.nextUrl

  if (!user && !isPublicRoute(pathname)) {
    const url = request.nextUrl.clone()
    url.pathname = '/giris'
    // Girişten sonra kullanıcıyı gitmek istediği sayfaya geri gönder.
    url.searchParams.set('devam', pathname)
    return NextResponse.redirect(url)
  }

  if (user && AUTH_ONLY_ROUTES.includes(pathname)) {
    const url = request.nextUrl.clone()
    url.pathname = '/panel'
    url.search = ''
    return NextResponse.redirect(url)
  }

  return supabaseResponse
}
