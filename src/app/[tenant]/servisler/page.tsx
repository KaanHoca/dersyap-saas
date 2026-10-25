import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Bus, ChevronRight, Route as RouteIcon, User } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { hasPermission, requireTenantContext } from '@/lib/auth/tenant-context'
import { createClient } from '@/lib/supabase/server'
import { formatPhone } from '@/lib/format'
import { hasFeature } from '@/lib/modules/features'
import { moduleSetting } from '@/lib/modules/settings'
import { AracDialog } from './arac-dialog'
import { GuzergahDialog } from './guzergah-dialog'
import { AracSil, GuzergahSil } from './servis-sil'
import { DIRECTIONS } from './guzergah-dialog'

function dirLabel(v: string) { return DIRECTIONS.find((d) => d.value === v)?.label ?? v }

export default async function ServislerPage({ params }: PageProps<'/[tenant]/servisler'>) {
  const { tenant: slug } = await params
  const context = await requireTenantContext(slug)
  if (!hasPermission(context, 'transport.route.read')) notFound()

  const canManage = hasPermission(context, 'transport.route.manage')
  const defaultDirection = moduleSetting<string>(context, 'transport', 'default_direction')
  const showDriver = hasFeature(context, 'transport.driver_info')

  const supabase = await createClient()
  const [routesRes, vehiclesRes] = await Promise.all([
    supabase.from('transport_routes')
      .select('id, name, vehicle_id, direction, description, transport_vehicles(plate), transport_route_students(count)')
      .eq('tenant_id', context.tenant.id).is('deleted_at', null).order('name'),
    supabase.from('transport_vehicles')
      .select('id, plate, driver_name, driver_phone, capacity, notes')
      .eq('tenant_id', context.tenant.id).is('deleted_at', null).order('plate'),
  ])

  const routes = (routesRes.data ?? []) as unknown as Array<{
    id: string; name: string; vehicle_id: string | null; direction: string; description: string | null
    transport_vehicles: { plate: string } | null
    transport_route_students: { count: number }[]
  }>
  const vehicles = (vehiclesRes.data ?? []) as Array<{
    id: string; plate: string; driver_name: string | null; driver_phone: string | null; capacity: number | null; notes: string | null
  }>
  const vehicleOpts = vehicles.map((v) => ({ id: v.id, plate: v.plate }))

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Servis ve Ulaşım</h1>
          <p className="text-sm text-muted-foreground">{routes.length} güzergah · {vehicles.length} araç</p>
        </div>
        {canManage && (
          <div className="flex gap-2">
            <AracDialog tenantSlug={slug} showDriver={showDriver} />
            <GuzergahDialog tenantSlug={slug} vehicles={vehicleOpts} defaultDirection={defaultDirection} />
          </div>
        )}
      </div>

      {/* Güzergahlar */}
      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-medium text-muted-foreground">Güzergahlar</h2>
        {routes.length === 0 ? (
          <div className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
            Henüz güzergah yok.{canManage && ' Yukarıdan güzergah ekleyin.'}
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {routes.map((r) => (
              <Card key={r.id} className="transition-all hover:border-primary/40 hover:shadow-md">
                <CardContent className="flex items-center gap-3 p-4">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary-accent">
                    <RouteIcon className="size-5" />
                  </span>
                  <Link href={`/${slug}/servisler/${r.id}`} className="min-w-0 flex-1">
                    <div className="truncate font-medium">{r.name}</div>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1"><User className="size-3" />{r.transport_route_students?.[0]?.count ?? 0}</span>
                      {r.transport_vehicles?.plate && <span className="inline-flex items-center gap-1"><Bus className="size-3" />{r.transport_vehicles.plate}</span>}
                      <Badge variant="outline" className="text-[0.6rem] text-muted-foreground">{dirLabel(r.direction)}</Badge>
                    </div>
                  </Link>
                  {canManage && (
                    <div className="flex items-center gap-0.5">
                      <GuzergahDialog tenantSlug={slug} vehicles={vehicleOpts} guzergah={{ id: r.id, name: r.name, vehicle_id: r.vehicle_id, direction: r.direction, description: r.description }} trigger="icon" />
                      <GuzergahSil tenantSlug={slug} rotaId={r.id} />
                    </div>
                  )}
                  <Link href={`/${slug}/servisler/${r.id}`} aria-label="Detay"><ChevronRight className="size-4 text-muted-foreground" /></Link>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Araçlar */}
      {vehicles.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-sm font-medium text-muted-foreground">Araçlar</h2>
          <Card>
            <CardHeader className="sr-only"><CardTitle>Araçlar</CardTitle></CardHeader>
            <CardContent className="flex flex-col divide-y p-0">
              {vehicles.map((v) => (
                <div key={v.id} className="flex items-center gap-3 px-4 py-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted">
                    <Bus className="size-4 text-muted-foreground" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="font-medium">{v.plate}</div>
                    <div className="text-xs text-muted-foreground">
                      {[showDriver ? v.driver_name : null, showDriver && v.driver_phone ? formatPhone(v.driver_phone) : null, v.capacity ? `${v.capacity} kişilik` : null].filter(Boolean).join(' · ') || '—'}
                    </div>
                  </div>
                  {canManage && (
                    <div className="flex items-center gap-0.5">
                      <AracDialog tenantSlug={slug} arac={v} trigger="icon" showDriver={showDriver} />
                      <AracSil tenantSlug={slug} aracId={v.id} />
                    </div>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        </section>
      )}
    </div>
  )
}
