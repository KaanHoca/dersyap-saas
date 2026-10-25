import { notFound } from 'next/navigation'
import { ArrowLeft, Bus, Clock, MapPin } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { ButtonLink } from '@/components/ui/button-link'
import { Card, CardContent } from '@/components/ui/card'
import { hasPermission, requireTenantContext } from '@/lib/auth/tenant-context'
import { hasFeature } from '@/lib/modules/features'
import { createClient } from '@/lib/supabase/server'
import { formatTime } from '@/lib/schedule'
import { OgrenciAtaDialog, OgrenciCikar } from './ogrenci-ata'
import { DIRECTIONS } from '../guzergah-dialog'

function dirLabel(v: string) { return DIRECTIONS.find((d) => d.value === v)?.label ?? v }

export default async function RotaDetayPage({ params }: PageProps<'/[tenant]/servisler/[rotaId]'>) {
  const { tenant: slug, rotaId } = await params
  const context = await requireTenantContext(slug)
  if (!hasPermission(context, 'transport.route.read')) notFound()

  const canManage = hasPermission(context, 'transport.route.manage')
  const showDriver = hasFeature(context, 'transport.driver_info')
  const showPickup = hasFeature(context, 'transport.pickup_details')

  const supabase = await createClient()
  const { data: route } = await supabase
    .from('transport_routes')
    .select('id, name, direction, description, transport_vehicles(plate, driver_name)')
    .eq('id', rotaId)
    .eq('tenant_id', context.tenant.id)
    .is('deleted_at', null)
    .single()
  if (!route) notFound()

  const vehicle = route.transport_vehicles as unknown as { plate: string; driver_name: string | null } | null

  const [assignedRes, studentsRes] = await Promise.all([
    supabase.from('transport_route_students')
      .select('id, stop_name, pickup_time, students(full_name)')
      .eq('route_id', rotaId).eq('tenant_id', context.tenant.id)
      .order(showPickup ? 'pickup_time' : 'created_at'),
    supabase.from('students').select('id, full_name').eq('tenant_id', context.tenant.id).is('deleted_at', null).order('full_name'),
  ])

  const assigned = (assignedRes.data ?? []) as unknown as Array<{
    id: string; stop_name: string | null; pickup_time: string | null; students: { full_name: string | null } | null
  }>
  const students = (studentsRes.data ?? []).map((s) => ({ id: s.id, full_name: s.full_name ?? '—' }))

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <ButtonLink href={`/${slug}/servisler`} variant="ghost" size="icon-sm" aria-label="Geri"><ArrowLeft className="size-4" /></ButtonLink>
          <div>
            <h1 className="text-2xl font-semibold">{route.name}</h1>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Badge variant="outline" className="text-[0.65rem] text-muted-foreground">{dirLabel(route.direction)}</Badge>
              {vehicle?.plate && <span className="inline-flex items-center gap-1"><Bus className="size-3.5" />{vehicle.plate}{showDriver && vehicle.driver_name ? ` · ${vehicle.driver_name}` : ''}</span>}
            </div>
          </div>
        </div>
        {canManage && <OgrenciAtaDialog tenantSlug={slug} rotaId={rotaId} students={students} showPickup={showPickup} />}
      </div>

      <Card>
        <CardContent className="p-0">
          {assigned.length === 0 ? (
            <p className="py-12 text-center text-sm text-muted-foreground">Bu güzergaha henüz öğrenci eklenmemiş.</p>
          ) : (
            <ul className="flex flex-col divide-y">
              {assigned.map((a) => (
                <li key={a.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="font-medium">{a.students?.full_name ?? '—'}</div>
                    {showPickup && (
                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        {a.stop_name && <span className="inline-flex items-center gap-1"><MapPin className="size-3" />{a.stop_name}</span>}
                        {a.pickup_time && <span className="inline-flex items-center gap-1"><Clock className="size-3" />{formatTime(a.pickup_time)}</span>}
                      </div>
                    )}
                  </div>
                  {canManage && <OgrenciCikar tenantSlug={slug} rotaId={rotaId} kayitId={a.id} />}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
