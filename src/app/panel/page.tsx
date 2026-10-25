import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Building2, ChevronRight, Plus } from 'lucide-react'

import { getMyTenants } from '@/lib/auth/tenant-context'
import { ButtonLink } from '@/components/ui/button-link'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

/**
 * Girişten sonraki dağıtıcı sayfa.
 *
 * Tek kurumu olan kullanıcı (çoğunluk) bu ekranı hiç görmez, doğrudan
 * kurumuna gider. Birden fazla kurumu olanlar seçim yapar.
 */
export default async function PanelPage() {
  const tenants = await getMyTenants()

  if (tenants.length === 0) {
    redirect('/kurum-olustur')
  }

  if (tenants.length === 1) {
    redirect(`/${tenants[0].slug}`)
  }

  return (
    <div className="mx-auto flex min-h-svh w-full max-w-md flex-col justify-center gap-6 p-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold">Kurum seçin</h1>
        <p className="text-sm text-muted-foreground">
          Birden fazla kurumda yetkiniz var.
        </p>
      </div>

      <div className="flex flex-col gap-3">
        {tenants.map((tenant) => (
          <Link key={tenant.id} href={`/${tenant.slug}`}>
            <Card className="transition-colors hover:border-primary/50 hover:bg-accent/40">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                    <Building2 className="size-5 text-muted-foreground" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <CardTitle className="truncate text-base">{tenant.name}</CardTitle>
                    <CardDescription className="truncate">
                      {tenant.title ?? 'Üye'}
                    </CardDescription>
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </div>
              </CardHeader>
            </Card>
          </Link>
        ))}
      </div>

      <ButtonLink href="/kurum-olustur" variant="outline">
        <Plus className="size-4" />
        Yeni kurum oluştur
      </ButtonLink>
    </div>
  )
}
