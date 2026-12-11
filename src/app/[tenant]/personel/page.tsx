import { notFound } from 'next/navigation'
import { Briefcase, CircleCheck, Mail, Phone } from 'lucide-react'

import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { hasPermission, requireModuleContext } from '@/lib/auth/tenant-context'
import { hasFeature } from '@/lib/modules/features'
import { createClient } from '@/lib/supabase/server'
import { formatPhone } from '@/lib/format'
import { employmentTypeLabel, staffStatusMeta, staffTypeLabel } from '@/lib/staff'
import { cn } from '@/lib/utils'
import { MusaitlikDialog, type MusaitlikSatiri } from './musaitlik-dialog'
import { formatTime, weekdayShort } from '@/lib/schedule'
import { PersonelDialog, type PersonelFormOzellikleri } from './personel-dialog'
import { HesapDialog } from './hesap-dialog'

function initials(name: string): string {
  const p = name.trim().split(/\s+/).filter(Boolean)
  if (!p.length) return '?'
  return ((p[0]![0] ?? '') + (p.length > 1 ? p[p.length - 1]![0] : '')).toLocaleUpperCase('tr-TR')
}

export default async function PersonelPage({ params }: PageProps<'/[tenant]/personel'>) {
  const { tenant: slug } = await params
  const context = await requireModuleContext(slug, 'hr')

  const canManage = hasPermission(context, 'hr.staff.manage')
  if (!canManage) {
    notFound()
  }

  const supabase = await createClient()
  const { data } = await supabase
    .from('staff')
    .select('id, first_name, last_name, full_name, staff_type, employment_type, title, phone, email, national_id, hire_date, status, membership_id, off_days')
    .eq('tenant_id', context.tenant.id)
    .is('deleted_at', null)
    .order('full_name')

  const musaitlikAcik = hasFeature(context, 'hr.availability')
  const musaitlikMap = new Map<string, MusaitlikSatiri[]>()
  if (musaitlikAcik) {
    const { data: av } = await supabase
      .from('staff_availability')
      .select('id, staff_id, day_of_week, start_time, end_time')
      .eq('tenant_id', context.tenant.id)
      .order('day_of_week')
      .order('start_time')
    for (const a of av ?? []) {
      const list = musaitlikMap.get(a.staff_id) ?? []
      list.push(a)
      musaitlikMap.set(a.staff_id, list)
    }
  }

  // Hesap davetleri: personel kendi hesabıyla girer (öğretmen kendi çizelgesini görür).
  const hesapYonetimi = hasPermission(context, 'core.member.manage')
  const [davetRes, rolRes] = hesapYonetimi
    ? await Promise.all([
        supabase.from('invitations').select('staff_id, email, expires_at')
          .eq('tenant_id', context.tenant.id).not('staff_id', 'is', null)
          .is('accepted_at', null).is('revoked_at', null).gt('expires_at', new Date().toISOString()),
        supabase.from('roles').select('code, name').eq('tenant_id', context.tenant.id)
          .neq('code', 'owner').order('sort_order'),
      ])
    : [{ data: [] }, { data: [] }]
  const bekleyenDavet = new Map<string, { email: string; sonGun: string }>()
  for (const d of davetRes.data ?? []) {
    if (d.staff_id) bekleyenDavet.set(d.staff_id, { email: d.email, sonGun: d.expires_at })
  }
  const roller = rolRes.data ?? []

  const ozellikler: PersonelFormOzellikleri = {
    identity: hasFeature(context, 'hr.identity'),
    employment: hasFeature(context, 'hr.employment'),
  }

  // Kapalı özelliğin verisi istemciye taşınmaz (silinmez, yalnızca gizlenir).
  const staff = (data ?? []).map((s) => ({
    ...s,
    national_id: ozellikler.identity ? s.national_id : null,
    hire_date: ozellikler.employment ? s.hire_date : null,
  }))

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Personel</h1>
          <p className="text-sm text-muted-foreground">
            {staff.length > 0 ? `${staff.length} personel` : 'Henüz personel yok'}
          </p>
        </div>
        <PersonelDialog tenantSlug={slug} ozellikler={ozellikler} />
      </div>

      {staff.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-muted/20 py-16 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground ring-1 ring-border shadow-sm">
            <Briefcase className="size-6 text-muted-foreground" />
          </span>
          <p className="font-medium">Henüz personel yok</p>
          <p className="max-w-md text-sm text-muted-foreground">
            Öğretmen ve personel ekleyin; sınıf ve ders programında öğretmen olarak atayabilirsiniz.
          </p>
          <PersonelDialog tenantSlug={slug} ozellikler={ozellikler} />
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {staff.map((s) => {
            const meta = staffStatusMeta(s.status)
            const musaitlik = musaitlikMap.get(s.id) ?? []
            return (
              <Card key={s.id} className="transition-shadow hover:shadow-md">
                <CardContent className="flex flex-col gap-3 p-4">
                  <div className="flex items-start gap-3">
                    <Avatar className="size-10">
                      <AvatarFallback>{initials(s.full_name ?? '')}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{s.full_name}</div>
                      <div className="truncate text-xs text-muted-foreground">
                        {s.title || staffTypeLabel(s.staff_type)}
                      </div>
                    </div>
                    <PersonelDialog tenantSlug={slug} ozellikler={ozellikler} staff={s} trigger="icon" />
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="outline" className={cn('text-[0.65rem] font-medium', meta.className)}>
                      {meta.label}
                    </Badge>
                    <Badge variant="outline" className="text-[0.65rem] text-muted-foreground">
                      {staffTypeLabel(s.staff_type)}
                    </Badge>
                    {ozellikler.employment && (
                      <Badge variant="outline" className="text-[0.65rem] text-muted-foreground">
                        {employmentTypeLabel(s.employment_type)}
                      </Badge>
                    )}
                    {(s.off_days ?? []).length > 0 && (
                      <Badge variant="outline" className="text-[0.65rem] text-muted-foreground">
                        İzin: {s.off_days.map((g) => weekdayShort(g)).join(', ')}
                      </Badge>
                    )}
                  </div>

                  {(s.phone || s.email) && (
                    <div className="flex flex-col gap-1 text-sm text-muted-foreground">
                      {s.phone && (
                        <a href={`tel:${s.phone}`} className="inline-flex items-center gap-1.5 hover:text-foreground">
                          <Phone className="size-3.5" />
                          {formatPhone(s.phone)}
                        </a>
                      )}
                      {s.email && (
                        <a href={`mailto:${s.email}`} className="inline-flex items-center gap-1.5 truncate hover:text-foreground">
                          <Mail className="size-3.5 shrink-0" />
                          <span className="truncate">{s.email}</span>
                        </a>
                      )}
                    </div>
                  )}
                  {hesapYonetimi && (
                    <div className="flex items-center justify-between gap-2 border-t pt-3">
                      {s.membership_id ? (
                        <span className="inline-flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400">
                          <CircleCheck className="size-3.5" />
                          Kendi hesabıyla giriyor
                        </span>
                      ) : (
                        <>
                          <span className="text-xs text-muted-foreground">
                            {bekleyenDavet.has(s.id) ? 'Davet gönderildi, kabul bekleniyor' : 'Hesabı yok'}
                          </span>
                          <HesapDialog
                            tenantSlug={slug}
                            kurumAdi={context.tenant.name}
                            personel={{ id: s.id, ad: s.full_name ?? '', email: s.email, telefon: s.phone }}
                            bekleyen={bekleyenDavet.get(s.id) ?? null}
                            roller={roller}
                            varsayilanRol={
                              roller.some((r) => r.code === 'teacher') && s.staff_type === 'teacher'
                                ? 'teacher'
                                : (roller.find((r) => r.code === 'assistant')?.code ?? roller[0]?.code ?? 'teacher')
                            }
                          />
                        </>
                      )}
                    </div>
                  )}
                  {musaitlikAcik && s.staff_type === 'teacher' && (
                    <div className="flex flex-col gap-2 border-t pt-3">
                      <p className="text-xs text-muted-foreground">
                        {musaitlik.length > 0
                          ? musaitlik
                              .map((m) => `${weekdayShort(m.day_of_week)} ${formatTime(m.start_time)}–${formatTime(m.end_time)}`)
                              .join(', ')
                          : 'Her saat müsait'}
                      </p>
                      <div>
                        <MusaitlikDialog
                          tenantSlug={slug}
                          staffId={s.id}
                          staffName={s.full_name ?? ''}
                          rows={musaitlik}
                        />
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
