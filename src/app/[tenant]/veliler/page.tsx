import { notFound } from 'next/navigation'
import { Mail, Phone, UserRound, Users } from 'lucide-react'

import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { ButtonLink } from '@/components/ui/button-link'
import { Card, CardContent } from '@/components/ui/card'
import { hasPermission, requireTenantContext } from '@/lib/auth/tenant-context'
import { hasFeature } from '@/lib/modules/features'
import { createClient } from '@/lib/supabase/server'
import { formatPhone } from '@/lib/format'
import { VeliArama } from './veli-arama'
import { VeliDialog } from './veli-dialog'

const PER_PAGE = 24

type Guardian = {
  id: string
  full_name: string
  first_name: string
  last_name: string
  phone: string | null
  email: string | null
  occupation: string | null
  phone_alt?: string | null
  student_count: number
  student_names: string | null
  total_count: number
}

function initials(name: string): string {
  const p = name.trim().split(/\s+/).filter(Boolean)
  if (!p.length) return '?'
  return ((p[0]![0] ?? '') + (p.length > 1 ? p[p.length - 1]![0] : '')).toLocaleUpperCase('tr-TR')
}

export default async function VelilerPage({ params, searchParams }: PageProps<'/[tenant]/veliler'>) {
  const { tenant: slug } = await params
  const sp = await searchParams
  const context = await requireTenantContext(slug)

  const canManage = hasPermission(context, 'students.guardian.manage')
  if (!hasPermission(context, 'students.guardian.read')) {
    notFound()
  }

  const query = typeof sp.q === 'string' ? sp.q : ''
  const page = Math.max(1, Number(sp.sayfa) || 1)

  const supabase = await createClient()
  const { data } = await supabase.rpc('search_guardians', {
    p_tenant_id: context.tenant.id,
    p_query: query || undefined,
    p_limit: PER_PAGE,
    p_offset: (page - 1) * PER_PAGE,
  })

  const ekBilgiler = hasFeature(context, 'students.guardian_details')
  const guardians = (data ?? []) as Guardian[]

  // search_guardians ikinci telefonu döndürmüyor; düzenleme penceresi mevcut
  // değeri göstermezse kayıtta silinirdi.
  if (ekBilgiler && canManage && guardians.length) {
    const { data: ek } = await supabase
      .from('guardians')
      .select('id, phone_alt')
      .eq('tenant_id', context.tenant.id)
      .in('id', guardians.map((g) => g.id))
    const phoneAlt = new Map((ek ?? []).map((g) => [g.id, g.phone_alt]))
    for (const g of guardians) g.phone_alt = phoneAlt.get(g.id) ?? null
  }
  const total = guardians[0]?.total_count ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PER_PAGE))

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-semibold">Veliler</h1>
        <p className="text-sm text-muted-foreground">
          {total > 0 ? `${total} veli` : 'Henüz veli yok'}
        </p>
      </div>

      <VeliArama initialQuery={query} />

      {guardians.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-muted/20 py-16 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground ring-1 ring-border shadow-sm">
            <UserRound className="size-6 text-muted-foreground" />
          </span>
          <p className="font-medium">{query ? 'Sonuç bulunamadı' : 'Henüz veli yok'}</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            {query
              ? 'Aramayla eşleşen veli yok.'
              : 'Veliler öğrenci kaydı sırasında eklenir. Öğrenci ekranından yeni kayıt oluşturun.'}
          </p>
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {guardians.map((g) => (
              <Card key={g.id} className="transition-shadow hover:shadow-md">
                <CardContent className="flex flex-col gap-3 p-4">
                  <div className="flex items-start gap-3">
                    <Avatar className="size-10">
                      <AvatarFallback>{initials(g.full_name)}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{g.full_name}</div>
                      {ekBilgiler && g.occupation && (
                        <div className="truncate text-xs text-muted-foreground">{g.occupation}</div>
                      )}
                    </div>
                    {canManage && <VeliDialog tenantSlug={slug} guardian={g} ekBilgiler={ekBilgiler} />}
                  </div>

                  <div className="flex flex-col gap-1.5 text-sm text-muted-foreground">
                    {g.phone && (
                      <a href={`tel:${g.phone}`} className="inline-flex items-center gap-1.5 hover:text-foreground">
                        <Phone className="size-3.5" />
                        {formatPhone(g.phone)}
                      </a>
                    )}
                    {g.email && (
                      <a href={`mailto:${g.email}`} className="inline-flex items-center gap-1.5 truncate hover:text-foreground">
                        <Mail className="size-3.5 shrink-0" />
                        <span className="truncate">{g.email}</span>
                      </a>
                    )}
                    {g.student_count > 0 && (
                      <span className="inline-flex items-start gap-1.5">
                        <Users className="mt-0.5 size-3.5 shrink-0" />
                        <span className="text-foreground">{g.student_names}</span>
                      </span>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">Sayfa {page} / {totalPages}</p>
              <div className="flex gap-2">
                <ButtonLink
                  href={`/${slug}/veliler?${new URLSearchParams({ ...(query ? { q: query } : {}), ...(page > 2 ? { sayfa: String(page - 1) } : {}) }).toString()}`}
                  variant="outline"
                  size="sm"
                  className={page <= 1 ? 'pointer-events-none opacity-50' : ''}
                >
                  Önceki
                </ButtonLink>
                <ButtonLink
                  href={`/${slug}/veliler?${new URLSearchParams({ ...(query ? { q: query } : {}), sayfa: String(page + 1) }).toString()}`}
                  variant="outline"
                  size="sm"
                  className={page >= totalPages ? 'pointer-events-none opacity-50' : ''}
                >
                  Sonraki
                </ButtonLink>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
