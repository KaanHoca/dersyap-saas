import type { Metadata } from 'next'
import { MailCheck } from 'lucide-react'

import { createClient } from '@/lib/supabase/server'
import { KurumOlusturFormu } from './kurum-olustur-formu'

export const metadata: Metadata = { title: 'Kurum Oluştur' }

export default async function KurumOlusturPage() {
  const supabase = await createClient()

  const [{ data: tenantTypes }, { data: davetler }] = await Promise.all([
    supabase
      .from('tenant_types')
      .select('code, name, description, icon')
      .eq('is_active', true)
      .order('sort_order'),
    // Bir kurumun daveti bekliyorsa kullanıcı yanlışlıkla kendi kurumunu açmasın.
    supabase.rpc('my_pending_invitations'),
  ])

  const uyari = (davetler ?? []).length > 0 && (
    <div className="flex items-start gap-3 rounded-lg border border-primary/30 bg-primary/[0.05] p-4 text-sm">
      <MailCheck className="mt-0.5 size-5 shrink-0 text-primary-accent" />
      <div>
        <p className="font-medium">{davetler!.map((d) => d.tenant_name).join(', ')} sizi ekibine davet etti.</p>
        <p className="mt-1 text-muted-foreground">
          Bu kuruma katılmak için kendi kurumunuzu açmayın: size gönderilen davet bağlantısını yeniden açın ve
          &ldquo;Daveti kabul et&rdquo;e basın.
        </p>
      </div>
    </div>
  )

  return <KurumOlusturFormu tenantTypes={tenantTypes ?? []} uyari={uyari} />
}
