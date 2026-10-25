import { notFound } from 'next/navigation'
import { HeartHandshake } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { hasPermission, requireModuleContext } from '@/lib/auth/tenant-context'
import { hasFeature } from '@/lib/modules/features'
import { createClient } from '@/lib/supabase/server'
import { formatDate } from '@/lib/format'
import { istanbulDateKey } from '@/lib/schedule'
import { guidanceTypeLabel } from '@/lib/guidance'
import { moduleSetting } from '@/lib/modules/settings'
import { RehberlikDialog } from './rehberlik-dialog'
import { GorusmeSil } from './gorusme-sil'

type GorusmeRow = {
  id: string
  student_id: string
  session_date: string
  session_type: string
  topic: string | null
  notes: string | null
  counselor_id: string | null
  students: { full_name: string | null } | null
  staff: { full_name: string | null } | null
}

export default async function RehberlikPage({ params }: PageProps<'/[tenant]/rehberlik'>) {
  const { tenant: slug } = await params
  const context = await requireModuleContext(slug, 'guidance')
  if (!hasPermission(context, 'guidance.session.read')) notFound()

  const canManage = hasPermission(context, 'guidance.session.manage')
  const showCounselor = hasFeature(context, 'guidance.counselor')

  const supabase = await createClient()
  const [gorusmeRes, studentsRes, staffRes] = await Promise.all([
    supabase
      .from('guidance_sessions')
      .select('id, student_id, session_date, session_type, topic, notes, counselor_id, students(full_name), staff(full_name)')
      .eq('tenant_id', context.tenant.id)
      .is('deleted_at', null)
      .order('session_date', { ascending: false }),
    supabase.from('students').select('id, full_name').eq('tenant_id', context.tenant.id).is('deleted_at', null).order('full_name'),
    showCounselor
      ? supabase.from('staff').select('id, full_name').eq('tenant_id', context.tenant.id).is('deleted_at', null).eq('status', 'active').order('full_name')
      : Promise.resolve({ data: [] as { id: string; full_name: string | null }[] }),
  ])

  // Kapalı özelliğin verisi istemciye taşınmaz (silinmez, yalnızca gizlenir).
  const gorusmeler = ((gorusmeRes.data ?? []) as unknown as GorusmeRow[]).map((g) => ({
    ...g,
    counselor_id: showCounselor ? g.counselor_id : null,
    staff: showCounselor ? g.staff : null,
  }))
  const students = (studentsRes.data ?? []).map((s) => ({ id: s.id, full_name: s.full_name ?? '—' }))
  const staffList = (staffRes.data ?? []).map((s) => ({ id: s.id, full_name: s.full_name ?? '—' }))
  const today = istanbulDateKey(new Date())
  const defaultSessionType = moduleSetting<string>(context, 'guidance', 'default_session_type')

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Rehberlik</h1>
          <p className="text-sm text-muted-foreground">
            {gorusmeler.length > 0 ? `${gorusmeler.length} görüşme kaydı` : 'Henüz görüşme kaydı yok'}
          </p>
        </div>
        {canManage && students.length > 0 && (
          <RehberlikDialog tenantSlug={slug} students={students} staffList={staffList} showCounselor={showCounselor} today={today} defaultSessionType={defaultSessionType} />
        )}
      </div>

      {gorusmeler.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-muted/20 py-16 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground ring-1 ring-border shadow-sm">
            <HeartHandshake className="size-6 text-muted-foreground" />
          </span>
          <p className="font-medium">Henüz görüşme kaydı yok</p>
          <p className="max-w-md text-sm text-muted-foreground">
            Öğrenci ve veli görüşmelerini, gözlemleri ve anketleri kaydederek rehberlik geçmişini tek yerde tutun.
          </p>
          {canManage && students.length > 0 && (
            <RehberlikDialog tenantSlug={slug} students={students} staffList={staffList} showCounselor={showCounselor} today={today} defaultSessionType={defaultSessionType} />
          )}
          {students.length === 0 && (
            <p className="text-xs text-muted-foreground">Önce öğrenci eklemelisiniz.</p>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border shadow-xs">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40">
                <TableHead>Öğrenci</TableHead>
                <TableHead>Tür</TableHead>
                <TableHead className="hidden md:table-cell">Konu</TableHead>
                {showCounselor && <TableHead className="hidden lg:table-cell">Rehber</TableHead>}
                <TableHead>Tarih</TableHead>
                {canManage && <TableHead className="w-10" />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {gorusmeler.map((g) => (
                <TableRow key={g.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{g.students?.full_name ?? '—'}</span>
                      {canManage && (
                        <RehberlikDialog tenantSlug={slug} students={students} staffList={staffList}
                          showCounselor={showCounselor} today={today} gorusme={g} trigger="icon" />
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-[0.65rem] text-muted-foreground">
                      {guidanceTypeLabel(g.session_type)}
                    </Badge>
                  </TableCell>
                  <TableCell className="hidden md:table-cell text-sm text-muted-foreground max-w-xs truncate">
                    {g.topic || '—'}
                  </TableCell>
                  {showCounselor && (
                    <TableCell className="hidden lg:table-cell text-sm text-muted-foreground">
                      {g.staff?.full_name ?? '—'}
                    </TableCell>
                  )}
                  <TableCell className="text-sm text-muted-foreground">{formatDate(g.session_date)}</TableCell>
                  {canManage && <TableCell><GorusmeSil tenantSlug={slug} gorusmeId={g.id} /></TableCell>}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
