import { notFound } from 'next/navigation'
import { ArrowLeft, Clock, MapPin, UserRound } from 'lucide-react'

import { ButtonLink } from '@/components/ui/button-link'
import { hasPermission, requireModuleContext } from '@/lib/auth/tenant-context'
import { hasFeature } from '@/lib/modules/features'
import { createClient } from '@/lib/supabase/server'
import { formatLongDate } from '@/lib/format'
import { formatSessionTime, istanbulDateKey } from '@/lib/schedule'
import type { AttendanceStatus } from '@/lib/attendance'
import { YoklamaFormu } from './yoklama-formu'

export default async function YoklamaAlPage({ params }: PageProps<'/[tenant]/yoklama/[dersId]'>) {
  const { tenant: slug, dersId } = await params
  const context = await requireModuleContext(slug, 'scheduling')

  if (!hasPermission(context, 'scheduling.attendance.record')) {
    notFound()
  }

  const supabase = await createClient()

  const { data: session } = await supabase
    .from('sessions')
    .select(
      'id, starts_at, ends_at, class_group_id, topic, staff!sessions_teacher_id_fkey(full_name), classrooms(name), class_groups(name)',
    )
    .eq('id', dersId)
    .eq('tenant_id', context.tenant.id)
    .single()

  if (!session) notFound()

  // Ders gününde aktif olan öğrenciler (roster) + varsa mevcut yoklama işareti
  const sessionDate = istanbulDateKey(session.starts_at)
  const [enrollRes, attendanceRes] = await Promise.all([
    supabase
      .from('enrollments')
      .select('student_id, enrolled_at, left_at, students(full_name)')
      .eq('class_group_id', session.class_group_id)
      .eq('status', 'active'),
    supabase
      .from('attendance')
      .select('student_id, status')
      .eq('session_id', dersId),
  ])

  const existing = new Map<string, AttendanceStatus>()
  for (const a of attendanceRes.data ?? []) {
    existing.set(a.student_id, a.status as AttendanceStatus)
  }

  const rows = (enrollRes.data ?? [])
    .filter((e) => {
      // Kayıt tarihi dersten sonraysa ya da ayrıldıysa listede olmasın
      if (e.enrolled_at && e.enrolled_at > sessionDate) return false
      if (e.left_at && e.left_at < sessionDate) return false
      return true
    })
    .map((e) => ({
      studentId: e.student_id,
      fullName: (e.students as unknown as { full_name: string } | null)?.full_name ?? '—',
      status: existing.get(e.student_id) ?? ('present' as AttendanceStatus),
    }))
    .sort((a, b) => a.fullName.localeCompare(b.fullName, 'tr'))

  const group = session.class_groups as unknown as { name: string } | null
  const teacher = session.staff as unknown as { full_name: string } | null
  const classroom = session.classrooms as unknown as { name: string } | null

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
      <div className="flex items-center gap-3">
        <ButtonLink href={`/${slug}/yoklama`} variant="ghost" size="icon-sm" aria-label="Yoklama listesine dön">
          <ArrowLeft className="size-4" />
        </ButtonLink>
        <div>
          <h1 className="text-xl font-semibold">{group?.name ?? 'Ders'}</h1>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm text-muted-foreground">
            <span>{formatLongDate(session.starts_at)}</span>
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3.5" />
              {formatSessionTime(session.starts_at)} – {formatSessionTime(session.ends_at)}
            </span>
            {teacher?.full_name && (
              <span className="inline-flex items-center gap-1">
                <UserRound className="size-3.5" />
                {teacher.full_name}
              </span>
            )}
            {classroom?.name && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3.5" />
                {classroom.name}
              </span>
            )}
          </div>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          Bu derste kayıtlı öğrenci yok. Önce gruba öğrenci ekleyin.
        </div>
      ) : (
        <YoklamaFormu
          tenantSlug={slug}
          sessionId={dersId}
          initialRows={rows}
          extended={hasFeature(context, 'scheduling.attendance_extended')}
        />
      )}
    </div>
  )
}
