import type { Metadata } from 'next'

import { DAVET_YOLU, type DavetOnizleme } from '@/lib/davet'
import { createClient } from '@/lib/supabase/server'
import { KayitFormu } from './kayit-formu'

export const metadata: Metadata = { title: 'Kayıt Ol' }

export default async function KayitPage({ searchParams }: PageProps<'/kayit'>) {
  const { devam } = await searchParams

  // Davet bağlantısından gelindiyse e-posta ve kurum adı davetten alınır.
  let davet: { devam: string; email: string; kurum: string } | undefined
  if (typeof devam === 'string' && DAVET_YOLU.test(devam)) {
    const supabase = await createClient()
    const { data } = await supabase.rpc('invitation_preview', { p_token: devam.slice('/davet/'.length) })
    const d = data as DavetOnizleme | null
    if (d?.status === 'valid') davet = { devam, email: d.email, kurum: d.tenant_name }
  }

  return <KayitFormu davet={davet} />
}
