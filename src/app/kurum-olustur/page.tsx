import type { Metadata } from 'next'

import { createClient } from '@/lib/supabase/server'
import { KurumOlusturFormu } from './kurum-olustur-formu'

export const metadata: Metadata = { title: 'Kurum Oluştur' }

export default async function KurumOlusturPage() {
  const supabase = await createClient()

  const { data: tenantTypes } = await supabase
    .from('tenant_types')
    .select('code, name, description, icon')
    .eq('is_active', true)
    .order('sort_order')

  return <KurumOlusturFormu tenantTypes={tenantTypes ?? []} />
}
