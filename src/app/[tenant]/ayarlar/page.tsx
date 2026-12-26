import { notFound } from 'next/navigation'

import { hasPermission, requireTenantContext } from '@/lib/auth/tenant-context'
import { createClient } from '@/lib/supabase/server'
import { AyarlarNav } from './ayarlar-nav'
import { KurumFormu } from './kurum-formu'
import { TemaSecici } from './tema-secici'
import { temaKodu } from '@/lib/tema'

export default async function AyarlarPage({ params }: PageProps<'/[tenant]/ayarlar'>) {
  const { tenant: slug } = await params
  const context = await requireTenantContext(slug)

  const canEditTenant = hasPermission(context, 'core.tenant.update')
  const canManageModules = hasPermission(context, 'core.module.manage')

  // Hiçbir ayar yetkisi yoksa erişim yok
  if (!canEditTenant && !canManageModules) {
    notFound()
  }

  const supabase = await createClient()
  const { data: tenant } = await supabase
    .from('tenants')
    .select('name, legal_name, email, phone, website, tax_office, tax_number, address, city, district')
    .eq('id', context.tenant.id)
    .single()
  const { data: temaSatiri } = canEditTenant
    ? await supabase.from('tenants').select('theme').eq('id', context.tenant.id).maybeSingle()
    : { data: null }

  const navItems = [
    { href: `/${slug}/ayarlar`, label: 'Kurum bilgileri' },
    ...(canManageModules ? [{ href: `/${slug}/ayarlar/moduller`, label: 'Plan ve Modüller' }] : []),
  ]

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <div>
        <h1 className="text-2xl font-semibold">Ayarlar</h1>
        <p className="text-sm text-muted-foreground">Kurum bilgileri ve tercihleri</p>
      </div>

      <AyarlarNav items={navItems} />

      {canEditTenant && (
        <TemaSecici tenantSlug={slug} secili={temaKodu(temaSatiri?.theme)} />
      )}

      {canEditTenant && tenant ? (
        <KurumFormu tenantSlug={slug} tenant={tenant} />
      ) : (
        <div className="rounded-lg p-6 text-center text-sm text-muted-foreground neu-inset-sm">
          Kurum bilgilerini düzenleme yetkiniz yok.
        </div>
      )}
    </div>
  )
}
