import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { createClient } from '@/lib/supabase/server'
import { SifreSifirlaFormu } from './sifre-sifirla-formu'

export const metadata: Metadata = { title: 'Yeni Şifre' }

/** Şifre sıfırlama bağlantısı (/auth/confirm) oturumu açıp buraya getirir. */
export default async function SifreSifirlaPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/sifremi-unuttum?hata=baglanti')

  return <SifreSifirlaFormu email={user.email ?? ''} />
}
