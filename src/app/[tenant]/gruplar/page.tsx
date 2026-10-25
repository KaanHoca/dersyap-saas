import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CalendarDays, Layers, MapPin, UserRound, Users } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { hasPermission, requireTenantContext, term } from '@/lib/auth/tenant-context'
import { createClient } from '@/lib/supabase/server'
import { formatDate } from '@/lib/format'
import { classGroupStatusMeta } from '@/lib/students'
import { cn } from '@/lib/utils'
import { GrupDialog } from './grup-dialog'
import { moduleSetting } from '@/lib/modules/settings'

type Group = {
  id: string
  name: string
  code: string | null
  course_id: string
  primary_teacher_id: string | null
  classroom_id: string | null
  branch_id: string | null
  start_date: string | null
  end_date: string | null
  capacity: number | null
  status: string
  notes: string | null
  courses: { name: string } | null
  staff: { full_name: string } | null
  classrooms: { name: string } | null
  enrollment_count: number
}

/** Grup formunun ihtiyaç duyduğu seçenek listeleri. */
async function loadOptions(supabase: Awaited<ReturnType<typeof createClient>>, tenantId: string) {
  const [courses, teachers, classrooms, branches] = await Promise.all([
    supabase.from('courses').select('id, name').eq('tenant_id', tenantId).eq('is_active', true).order('name'),
    supabase
      .from('staff')
      .select('id, full_name')
      .eq('tenant_id', tenantId)
      .eq('staff_type', 'teacher')
      .is('deleted_at', null)
      .order('full_name'),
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

export default async function GruplarPage({ params }: PageProps<'/[tenant]/gruplar'>) {
  const { tenant: slug } = await params
  const context = await requireTenantContext(slug)

  const canManage = hasPermission(context, 'academics.class_group.manage')
  if (!hasPermission(context, 'students.student.read') && !canManage) {
    notFound()
  }

  const supabase = await createClient()

  const { data } = await supabase
    .from('class_groups')
    .select(
      'id, name, code, course_id, primary_teacher_id, classroom_id, branch_id, start_date, end_date, capacity, status, notes, courses(name), staff!class_groups_primary_teacher_id_fkey(full_name), classrooms(name), enrollments(count)',
    )
    .eq('tenant_id', context.tenant.id)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })

  const groups: Group[] = (data ?? []).map((g) => ({
    ...g,
    courses: g.courses as unknown as { name: string } | null,
    staff: g.staff as unknown as { full_name: string } | null,
    classrooms: g.classrooms as unknown as { name: string } | null,
    enrollment_count:
      (g.enrollments as unknown as Array<{ count: number }>)?.[0]?.count ?? 0,
  }))

  const options = await loadOptions(supabase, context.tenant.id)

  const groupTerm = term(context, 'class_group', 'Grup')
  const courseTerm = term(context, 'course', 'Program')
  const defaultGroupCapacity = moduleSetting<number>(context, 'academics', 'default_group_capacity')

  const hasCourses = options.courses.length > 0

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{groupTerm}lar</h1>
          <p className="text-sm text-muted-foreground">
            {groups.length > 0 ? `${groups.length} ${groupTerm.toLocaleLowerCase('tr-TR')}` : 'Henüz kayıt yok'}
          </p>
        </div>
        {canManage && hasCourses && (
          <GrupDialog tenantSlug={slug} {...options} groupTerm={groupTerm} courseTerm={courseTerm} defaultCapacity={defaultGroupCapacity} />
        )}
      </div>

      {!hasCourses ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-muted/20 py-16 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground ring-1 ring-border shadow-sm">
            <Layers className="size-6 text-muted-foreground" />
          </span>
          <p className="font-medium">Önce {courseTerm.toLocaleLowerCase('tr-TR')} gerekli</p>
          <p className="max-w-md text-sm text-muted-foreground">
            {groupTerm}lar bir {courseTerm.toLocaleLowerCase('tr-TR')}a bağlanır. Devam etmek için önce
            en az bir {courseTerm.toLocaleLowerCase('tr-TR')} tanımlayın.
          </p>
          <Link href={`/${slug}/programlar`} className="text-sm font-medium text-primary-accent underline underline-offset-4">
            {courseTerm}lara git
          </Link>
        </div>
      ) : groups.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-muted/20 py-16 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground ring-1 ring-border shadow-sm">
            <Layers className="size-6 text-muted-foreground" />
          </span>
          <p className="font-medium">Henüz {groupTerm.toLocaleLowerCase('tr-TR')} yok</p>
          <p className="max-w-md text-sm text-muted-foreground">
            İlk {groupTerm.toLocaleLowerCase('tr-TR')}ı oluşturun, ardından öğrenci ekleyip ders programı tanımlayın.
          </p>
          {canManage && (
            <GrupDialog tenantSlug={slug} {...options} groupTerm={groupTerm} courseTerm={courseTerm} defaultCapacity={defaultGroupCapacity} />
          )}
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {groups.map((g) => {
            const meta = classGroupStatusMeta(g.status)
            const full = g.capacity != null && g.enrollment_count >= g.capacity
            return (
              <Link key={g.id} href={`/${slug}/gruplar/${g.id}`}>
                <Card className="h-full transition-colors hover:border-primary/40">
                  <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
                    <div className="min-w-0">
                      <CardTitle className="truncate text-base">{g.name}</CardTitle>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {g.courses?.name ?? '—'}
                      </p>
                    </div>
                    <Badge variant="outline" className={cn('shrink-0 font-medium', meta.className)}>
                      {meta.label}
                    </Badge>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-1.5 text-sm text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="size-3.5" />
                      <span className={cn(full && 'text-amber-600 dark:text-amber-500')}>
                        {g.enrollment_count}
                        {g.capacity != null ? ` / ${g.capacity}` : ''} öğrenci
                      </span>
                    </span>
                    {g.staff?.full_name && (
                      <span className="inline-flex items-center gap-1.5">
                        <UserRound className="size-3.5" />
                        {g.staff.full_name}
                      </span>
                    )}
                    {g.classrooms?.name && (
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="size-3.5" />
                        {g.classrooms.name}
                      </span>
                    )}
                    {(g.start_date || g.end_date) && (
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarDays className="size-3.5" />
                        {formatDate(g.start_date)}
                        {g.end_date ? ` – ${formatDate(g.end_date)}` : ''}
                      </span>
                    )}
                  </CardContent>
                </Card>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
