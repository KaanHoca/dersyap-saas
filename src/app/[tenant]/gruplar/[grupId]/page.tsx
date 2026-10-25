import Link from 'next/link'
import { notFound } from 'next/navigation'
import {
  ArrowLeft,
  CalendarClock,
  CalendarDays,
  GraduationCap,
  MapPin,
  Users,
  UserRound,
} from 'lucide-react'

import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { ButtonLink } from '@/components/ui/button-link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { hasPermission, requireTenantContext, term } from '@/lib/auth/tenant-context'
import { createClient } from '@/lib/supabase/server'
import { formatDate } from '@/lib/format'
import { classGroupStatusMeta } from '@/lib/students'
import { cn } from '@/lib/utils'
import { GrupDialog } from '../grup-dialog'
import { GrupArsivle } from './grup-arsivle'
import { OgrenciEkle } from './ogrenci-ekle'
import { KayitKaldir } from './kayit-kaldir'

function initials(name: string | null): string {
  const p = (name ?? '').trim().split(/\s+/).filter(Boolean)
  if (!p.length) return '?'
  return ((p[0]![0] ?? '') + (p.length > 1 ? p[p.length - 1]![0] : '')).toLocaleUpperCase('tr-TR')
}

async function loadOptions(supabase: Awaited<ReturnType<typeof createClient>>, tenantId: string) {
  const [courses, teachers, classrooms, branches] = await Promise.all([
    supabase.from('courses').select('id, name').eq('tenant_id', tenantId).eq('is_active', true).order('name'),
    supabase.from('staff').select('id, full_name').eq('tenant_id', tenantId).eq('staff_type', 'teacher').is('deleted_at', null).order('full_name'),
    supabase.from('classrooms').select('id, name').eq('tenant_id', tenantId).eq('is_active', true).order('name'),
    supabase.from('branches').select('id, name').eq('tenant_id', tenantId).is('deleted_at', null).eq('is_active', true).order('name'),
  ])
  return {
    courses: courses.data ?? [],
    teachers: (teachers.data ?? []).map((t) => ({ id: t.id, name: t.full_name ?? '—' })),
    classrooms: classrooms.data ?? [],
    branches: branches.data ?? [],
  }
}

export default async function GrupDetayPage({ params }: PageProps<'/[tenant]/gruplar/[grupId]'>) {
  const { tenant: slug, grupId } = await params
  const context = await requireTenantContext(slug)

  const canManage = hasPermission(context, 'academics.class_group.manage')
  const canEnroll = hasPermission(context, 'academics.enrollment.manage')
  if (!hasPermission(context, 'students.student.read') && !canManage) {
    notFound()
  }

  const supabase = await createClient()

  const { data: group } = await supabase
    .from('class_groups')
    .select(
      'id, name, code, course_id, primary_teacher_id, classroom_id, branch_id, start_date, end_date, capacity, status, notes, courses(name, subjects(name, color)), staff!class_groups_primary_teacher_id_fkey(full_name), classrooms(name)',
    )
    .eq('id', grupId)
    .eq('tenant_id', context.tenant.id)
    .is('deleted_at', null)
    .single()

  if (!group) {
    notFound()
  }

  const { data: enrollments } = await supabase
    .from('enrollments')
    .select('id, enrolled_at, students(id, full_name, student_no, grade_level)')
    .eq('class_group_id', grupId)
    .eq('status', 'active')
    .order('enrolled_at', { ascending: true })

  const rows = (enrollments ?? []) as Array<{
    id: string
    enrolled_at: string
    students: { id: string; full_name: string | null; student_no: string | null; grade_level: string | null } | null
  }>

  const course = group.courses as unknown as { name: string; subjects: { name: string; color: string | null } | null } | null
  const teacher = group.staff as unknown as { full_name: string } | null
  const classroom = group.classrooms as unknown as { name: string } | null

  const groupTerm = term(context, 'class_group', 'Grup')
  const courseTerm = term(context, 'course', 'Program')
  const studentTerm = term(context, 'student', 'Öğrenci')
  const meta = classGroupStatusMeta(group.status)
  const options = canManage ? await loadOptions(supabase, context.tenant.id) : null

  const count = rows.length
  const full = group.capacity != null && count >= group.capacity

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5">
      {/* Başlık */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <ButtonLink href={`/${slug}/gruplar`} variant="ghost" size="icon-sm" aria-label="Listeye dön">
            <ArrowLeft className="size-4" />
          </ButtonLink>
          <span
            className="size-10 shrink-0 rounded-lg"
            style={{ backgroundColor: course?.subjects?.color ?? 'var(--muted)' }}
            aria-hidden
          />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold">{group.name}</h1>
              <Badge variant="outline" className={cn('font-medium', meta.className)}>
                {meta.label}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">{course?.name ?? courseTerm}</p>
          </div>
        </div>
        {canManage && options && (
          <div className="flex items-center gap-1">
            {hasPermission(context, 'scheduling.session.manage') && (
              <ButtonLink href={`/${slug}/gruplar/${grupId}/program`} variant="outline" size="sm">
                <CalendarClock className="size-4" />
                Ders programı
              </ButtonLink>
            )}
            <GrupDialog
              tenantSlug={slug}
              {...options}
              group={group}
              groupTerm={groupTerm}
              courseTerm={courseTerm}
              trigger="icon"
            />
            <GrupArsivle tenantSlug={slug} grupId={grupId} grupAdi={group.name} />
          </div>
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Öğrenciler */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <CardTitle className="text-base">
                {studentTerm}ler
                <span className={cn('ml-2 text-sm font-normal', full ? 'text-amber-600 dark:text-amber-500' : 'text-muted-foreground')}>
                  {count}
                  {group.capacity != null ? ` / ${group.capacity}` : ''}
                </span>
              </CardTitle>
              {canEnroll && (
                <OgrenciEkle
                  tenantSlug={slug}
                  tenantId={context.tenant.id}
                  grupId={grupId}
                  studentTerm={studentTerm}
                />
              )}
            </CardHeader>
            <CardContent>
              {rows.length === 0 ? (
                <div className="flex flex-col items-center gap-2 py-8 text-center">
                  <Users className="size-8 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">
                    Henüz {studentTerm.toLocaleLowerCase('tr-TR')} eklenmemiş.
                  </p>
                </div>
              ) : (
                <ul className="flex flex-col divide-y">
                  {rows.map((e) => (
                    <li key={e.id} className="flex items-center gap-3 py-2 first:pt-0 last:pb-0">
                      <Avatar className="size-9">
                        <AvatarFallback className="text-xs">
                          {initials(e.students?.full_name ?? null)}
                        </AvatarFallback>
                      </Avatar>
                      <Link
                        href={`/${slug}/ogrenciler/${e.students?.id}`}
                        className="min-w-0 flex-1 hover:text-primary-accent"
                      >
                        <div className="truncate text-sm font-medium">
                          {e.students?.full_name ?? '—'}
                        </div>
                        <div className="truncate text-xs text-muted-foreground">
                          {[e.students?.student_no, e.students?.grade_level].filter(Boolean).join(' · ') ||
                            `Kayıt: ${formatDate(e.enrolled_at)}`}
                        </div>
                      </Link>
                      {canEnroll && (
                        <KayitKaldir tenantSlug={slug} grupId={grupId} enrollmentId={e.id} />
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Bilgiler */}
        <div className="flex flex-col gap-5">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Bilgiler</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 text-sm">
              <Bilgi icon={GraduationCap} label={courseTerm} value={course?.name} />
              <Bilgi icon={UserRound} label="Öğretmen" value={teacher?.full_name} />
              <Bilgi icon={MapPin} label="Derslik" value={classroom?.name} />
              <Bilgi
                icon={CalendarDays}
                label="Dönem"
                value={
                  group.start_date || group.end_date
                    ? `${formatDate(group.start_date)}${group.end_date ? ` – ${formatDate(group.end_date)}` : ''}`
                    : null
                }
              />
              {group.code && <Bilgi icon={Users} label="Kod" value={group.code} />}
            </CardContent>
          </Card>

          {group.notes && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Notlar</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-wrap text-sm text-muted-foreground">{group.notes}</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}

function Bilgi({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Users
  label: string
  value: string | null | undefined
}) {
  if (!value) return null
  return (
    <div className="flex items-start gap-2.5">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <div>
        <div className="text-xs text-muted-foreground">{label}</div>
        <div>{value}</div>
      </div>
    </div>
  )
}
