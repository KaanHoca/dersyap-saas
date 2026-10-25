import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'

import { env } from '@/lib/env'
import type { Database } from './database.types'

/**
 * Sunucu tarafı Supabase istemcisi (Server Component, Route Handler, Server Action).
 *
 * Her istek için yeni bir istemci oluşturulur; modül seviyesinde paylaşılan bir
 * istemci, bir kullanıcının oturumunun başka bir isteğe sızmasına yol açar.
 */
export async function createClient() {
  const cookieStore = await cookies()

  return createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options)
            }
          } catch {
            // Server Component içinden çerez yazılamaz. Oturum yenileme zaten
            // proxy katmanında yapıldığı için bu durumu yutmak güvenli.
          }
        },
      },
    },
  )
}
