import { notFound } from 'next/navigation'
import { Building2, Users } from 'lucide-react'

import { Card, CardContent } from '@/components/ui/card'
import { hasPermission, requireTenantContext, term } from '@/lib/auth/tenant-context'
import { createClient } from '@/lib/supabase/server'
import { DerslikDialog } from './derslik-dialog'

export default async function DersliklerPage({ params }: PageProps<'/[tenant]/derslikler'>) {
  const { tenant: slug } = await params
  const context = await requireTenantContext(slug)

  if (!hasPermission(context, 'academics.classroom.manage')) {
    notFound()
  }

  const supabase = await createClient()
  const [{ data: classrooms }, { data: branches }] = await Promise.all([
    supabase
      .from('classrooms')
      .select('id, name, capacity, branch_id, branches(name)')
      .eq('tenant_id', context.tenant.id)
      .eq('is_active', true)
      .order('name'),
    supabase
      .from('branches')
      .select('id, name')
      .eq('tenant_id', context.tenant.id)
      .is('deleted_at', null)
      .eq('is_active', true)
      .order('name'),
  ])

  const rooms = classrooms ?? []
  const classroomTerm = term(context, 'classroom', 'Derslik')
  const multiBranch = (branches ?? []).length > 1

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{classroomTerm}ler</h1>
          <p className="text-sm text-muted-foreground">
            {rooms.length > 0 ? `${rooms.length} ${classroomTerm.toLocaleLowerCase('tr-TR')}` : 'Henüz tanım yok'}
          </p>
        </div>
        <DerslikDialog tenantSlug={slug} branches={branches ?? []} />
      </div>

      {rooms.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-muted/20 py-16 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground ring-1 ring-border shadow-sm">
            <Building2 className="size-6 text-muted-foreground" />
          </span>
          <p className="font-medium">Henüz {classroomTerm.toLocaleLowerCase('tr-TR')} yok</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            {classroomTerm}ler, ders programı oluştururken çakışma kontrolü için kullanılır.
          </p>
          <DerslikDialog tenantSlug={slug} branches={branches ?? []} />
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rooms.map((r) => (
            <Card key={r.id} className="transition-shadow hover:shadow-md">
              <CardContent className="flex items-center gap-3 p-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                  <Building2 className="size-5 text-muted-foreground" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{r.name}</div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    {r.capacity != null && (
                      <span className="inline-flex items-center gap-1">
                        <Users className="size-3" />
                        {r.capacity} kişi
                      </span>
                    )}
                    {multiBranch && (r.branches as unknown as { name: string } | null)?.name && (
                      <span>{(r.branches as unknown as { name: string }).name}</span>
                    )}
                  </div>
                </div>
                <DerslikDialog
                  tenantSlug={slug}
                  branches={branches ?? []}
                  classroom={r}
                  trigger="icon"
                />
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
