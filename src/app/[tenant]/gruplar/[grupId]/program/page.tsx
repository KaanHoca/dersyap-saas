import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, CalendarClock, CalendarDays, Clock, MapPin, UserRound } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { ButtonLink } from '@/components/ui/button-link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { hasPermission, requireTenantContext, term } from '@/lib/auth/tenant-context'
import { createClient } from '@/lib/supabase/server'
import { formatTime, weekdayLabel } from '@/lib/schedule'
import { hasFeature } from '@/lib/modules/features'
import { SeriDialog } from './seri-dialog'
import { SeriSil } from './seri-sil'
import { DersUret } from './ders-uret'

export default async function GrupProgramPage({
  params,
}: PageProps<'/[tenant]/gruplar/[grupId]/program'>) {
  const { tenant: slug, grupId } = await params
  const context = await requireTenantContext(slug)

  if (!hasPermission(context, 'scheduling.session.manage')) {
    notFound()
  }

  const supabase = await createClient()

  const { data: group } = await supabase
    .from('class_groups')
    .select('id, name, start_date, end_date, primary_teacher_id, classroom_id')
    .eq('id', grupId)
    .eq('tenant_id', context.tenant.id)
    .is('deleted_at', null)
    .single()

  if (!group) notFound()

  const [seriesRes, teachersRes, classroomsRes, sessionCountRes] = await Promise.all([
    supabase
      .from('session_series')
      .select('id, day_of_week, start_time, end_time, staff!session_series_teacher_id_fkey(full_name), classrooms(name)')
      .eq('class_group_id', grupId)
      .eq('is_active', true)
      .order('day_of_week')
      .order('start_time'),
    supabase.from('staff').select('id, full_name').eq('tenant_id', context.tenant.id).eq('staff_type', 'teacher').is('deleted_at', null).order('full_name'),
    supabase.from('classrooms').select('id, name').eq('tenant_id', context.tenant.id).eq('is_active', true).order('name'),
    supabase.from('sessions').select('id', { count: 'exact', head: true }).eq('class_group_id', grupId).neq('status', 'cancelled'),
  ])

  const series = (seriesRes.data ?? []).map((s) => ({
    ...s,
    staff: s.staff as unknown as { full_name: string } | null,
    classrooms: s.classrooms as unknown as { name: string } | null,
  }))
  const ogretmen = hasFeature(context, 'academics.teacher_assignment')
  const derslik = hasFeature(context, 'academics.classrooms')
  const teachers = (teachersRes.data ?? []).map((t) => ({ id: t.id, name: t.full_name ?? '—' }))
  const classrooms = classroomsRes.data ?? []
  const sessionCount = sessionCountRes.count ?? 0

  const groupTerm = term(context, 'class_group', 'Grup')
  const sessionTerm = term(context, 'session', 'Ders')

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <div className="flex items-center gap-3">
        <ButtonLink href={`/${slug}/gruplar/${grupId}`} variant="ghost" size="icon-sm" aria-label="Gruba dön">
          <ArrowLeft className="size-4" />
        </ButtonLink>
        <div>
          <h1 className="text-2xl font-semibold">Ders programı</h1>
          <p className="text-sm text-muted-foreground">{group.name}</p>
        </div>
      </div>

      {/* Haftalık ders saatleri */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base">Haftalık {sessionTerm.toLocaleLowerCase('tr-TR')} saatleri</CardTitle>
          <SeriDialog
            tenantSlug={slug}
            grupId={grupId}
            teachers={teachers}
            classrooms={classrooms}
            showTeacher={ogretmen}
            showClassroom={derslik}
          />
        </CardHeader>
        <CardContent>
          {series.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-8 text-center">
              <CalendarClock className="size-8 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                Henüz ders saati tanımlanmamış. Haftalık tekrarlayan saatleri ekleyin,
                sonra dersleri üretin.
              </p>
            </div>
          ) : (
            <ul className="flex flex-col divide-y">
              {series.map((s) => (
                <li key={s.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                  <Badge variant="outline" className="w-24 shrink-0 justify-center border-primary/20 bg-primary/15 text-primary-accent">
                    {weekdayLabel(s.day_of_week)}
                  </Badge>
                  <span className="inline-flex items-center gap-1.5 text-sm font-medium">
                    <Clock className="size-3.5 text-muted-foreground" />
                    {formatTime(s.start_time)} – {formatTime(s.end_time)}
                  </span>
                  <div className="ml-auto flex items-center gap-3 text-xs text-muted-foreground">
                    {ogretmen && s.staff?.full_name && (
                      <span className="inline-flex items-center gap-1">
                        <UserRound className="size-3.5" />
                        {s.staff.full_name}
                      </span>
                    )}
                    {derslik && s.classrooms?.name && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="size-3.5" />
                        {s.classrooms.name}
                      </span>
                    )}
                    <SeriSil tenantSlug={slug} grupId={grupId} seriId={s.id} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Ders üretimi */}
      {series.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Dersleri oluştur</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground">
              Haftalık saatlerden {group.start_date ? '' : 'bugünden itibaren '}
              dönem boyunca gerçek dersler üretilir. Resmî tatiller atlanır,
              öğretmen/derslik çakışmaları es geçilir. Tekrar çalıştırmak güvenlidir.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <DersUret tenantSlug={slug} grupId={grupId} />
              {sessionCount > 0 && (
                <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                  <CalendarDays className="size-4" />
                  {sessionCount} {sessionTerm.toLocaleLowerCase('tr-TR')} oluşturulmuş
                </span>
              )}
              <Link href={`/${slug}/takvim`} className="text-sm font-medium text-primary-accent underline underline-offset-4">
                Takvimde gör
              </Link>
            </div>
            {!group.start_date && (
              <p className="text-xs text-amber-600 dark:text-amber-500">
                Not: {groupTerm.toLocaleLowerCase('tr-TR')} için başlangıç/bitiş tarihi
                girilmemiş; dersler bugünden itibaren 16 hafta üretilir. Kesin dönem için
                grup bilgilerine tarih ekleyin.
              </p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
