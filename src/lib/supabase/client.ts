'use client'

import { createBrowserClient } from '@supabase/ssr'

import { env } from '@/lib/env'
import type { Database } from './database.types'

/**
 * Tarayıcı tarafı Supabase istemcisi.
 *
 * Bu istemci anon anahtarla çalışır; eriştiği her satır RLS politikalarından
 * geçer. Yetki kontrolünü buraya yazmak yerine veritabanına bırakıyoruz.
 */
export function createClient() {
  return createBrowserClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  )
}
