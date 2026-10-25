import type { NextRequest } from 'next/server'

import { updateSession } from '@/lib/supabase/proxy'

export async function proxy(request: NextRequest) {
  return await updateSession(request)
}

export const config = {
  matcher: [
    /*
     * Statik dosyalar ve görseller dışındaki tüm rotalar. Bunları dışarıda
     * bırakmak, her görsel isteğinde Supabase'e gereksiz bir çağrı yapılmasını
     * önler.
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|woff2?)$).*)',
  ],
}
