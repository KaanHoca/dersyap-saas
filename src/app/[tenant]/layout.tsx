import { AlertTriangle } from 'lucide-react'
import Link from 'next/link'

import { KenarMenu } from '@/components/panel/kenar-menu'
import { KullaniciMenusu } from '@/components/panel/kullanici-menusu'
import { Separator } from '@/components/ui/separator'
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from '@/components/ui/sidebar'
import { getCurrentUser, requireTenantContext } from '@/lib/auth/tenant-context'
import { createClient } from '@/lib/supabase/server'
import { temaKodu } from '@/lib/tema'

export default async function TenantLayout({
  children,
  params,
}: LayoutProps<'/[tenant]'>) {
  const { tenant: slug } = await params

  // Kullanıcı bu kurumun üyesi değilse RLS satırı gizler ve burada 404 döner.
  const context = await requireTenantContext(slug)
  const user = await getCurrentUser()

  const supabase = await createClient()
  const [{ data: profile }, { data: temaSatiri }] = await Promise.all([
    supabase.from('profiles').select('full_name, email').eq('id', user?.id ?? '').single(),
    supabase.from('tenants').select('theme').eq('id', context.tenant.id).maybeSingle(),
  ])
  // Sorgu başarısızsa (ör. sütun henüz yoksa) varsayılan krem tema kalır.
  const tema = temaKodu(temaSatiri?.theme)

  return (
    <SidebarProvider>
      {/* Kurum teması: globals.css bu işaretçiyi :root:has() ile okur. */}
      <div hidden data-tema={tema} />
      <KenarMenu context={context} />
      <SidebarInset>
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b border-border/70 bg-background/80 px-4 backdrop-blur-md supports-[backdrop-filter]:bg-background/65">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mr-2 h-4" />
          <span className="text-sm font-medium">{context.tenant.name}</span>

          <div className="ml-auto flex items-center gap-2">
            {context.tenant.status === 'trial' &&
              context.tenant.trial_days_left !== null && (
                <Link
                  href={`/${context.tenant.slug}/ayarlar/abonelik`}
                  className="hidden items-center gap-1.5 rounded-md bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-900 hover:bg-amber-100 sm:flex dark:bg-amber-950/40 dark:text-amber-200"
                >
                  <AlertTriangle className="size-3.5" />
                  Deneme süresi: {context.tenant.trial_days_left} gün
                </Link>
              )}

            <KullaniciMenusu
              fullName={profile?.full_name || 'Kullanıcı'}
              email={profile?.email || user?.email || ''}
              title={context.membership.title}
              tenantSlug={context.tenant.slug}
            />
          </div>
        </header>

        <main className="mx-auto flex w-full max-w-[1400px] flex-1 flex-col gap-4 p-4 md:p-6">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  )
}
