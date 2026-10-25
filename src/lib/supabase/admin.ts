import 'server-only'

import { createClient as createSupabaseClient } from '@supabase/supabase-js'

import { env, getServiceRoleKey } from '@/lib/env'
import type { Database } from './database.types'

/**
 * RLS'i atlayan yönetim istemcisi.
 *
 * Yalnızca kullanıcı bağlamı olmayan işlemler için: davet e-postası gönderimi,
 * zamanlanmış görevler, kurum silme gibi. Bir kullanıcının isteğini işlerken
 * bunu kullanmak, tüm kiracı izolasyonunu devre dışı bırakır — kullanmadan önce
 * gerçekten gerekli olup olmadığını sorgulayın.
 */
export function createAdminClient() {
  return createSupabaseClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    getServiceRoleKey(),
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    },
  )
}
