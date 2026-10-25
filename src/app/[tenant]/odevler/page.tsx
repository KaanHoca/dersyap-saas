import { notFound } from 'next/navigation'
import { ClipboardList, CalendarClock } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { hasPermission, requireTenantContext, term } from '@/lib/auth/tenant-context'
import { createClient } from '@/lib/supabase/server'
import { formatDate } from '@/lib/format'
import { istanbulDateKey, addDays } from '@/lib/schedule'
import { hasFeature } from '@/lib/modules/features'
import { moduleSetting } from '@/lib/modules/settings'
import { OdevDialog } from './odev-dialog'
import { OdevSil } from './odev-sil'

type OdevRow = {
  id: string
  title: string
  description: string | null
  class_group_id: string | null
  subject_id: string | null
  assigned_date: string
  due_date: string | null
  class_groups: { name: string } | null
  subjects: { name: string } | null
}

export default async function OdevlerPage({ params }: PageProps<'/[tenant]/odevler'>) {
  const { tenant: slug } = await params
  const context = await requireTenantContext(slug)
  if (!hasPermission(context, 'homework.assignment.read')) notFound()

  const canManage = hasPermission(context, 'homework.assignment.manage')
  const groupTerm = term(context, 'class_group', 'Grup')

  const showSubject = hasFeature(context, 'homework.subject_link')
  const showOverdue = hasFeature(context, 'homework.overdue_badge')

  const supabase = await createClient()
  const [odevRes, groupsRes, subjectsRes] = await Promise.all([
    supabase
      .from('assignments')
      .select('id, title, description, class_group_id, subject_id, assigned_date, due_date, class_groups(name), subjects(name)')
      .eq('tenant_id', context.tenant.id)
      .is('deleted_at', null)
      .order('assigned_date', { ascending: false }),
    supabase.from('class_groups').select('id, name').eq('tenant_id', context.tenant.id).is('deleted_at', null).order('name'),
    showSubject
      ? supabase.from('subjects').select('id, name').eq('tenant_id', context.tenant.id).eq('is_active', true).order('name')
      : Promise.resolve({ data: [] as { id: string; name: string }[] }),
  ])

  const odevler = (odevRes.data ?? []) as unknown as OdevRow[]
  const groups = groupsRes.data ?? []
  const subjects = subjectsRes.data ?? []
  const today = istanbulDateKey(new Date())
  const dueDays = moduleSetting<number>(context, 'homework', 'default_due_days')
  const defaultDue = dueDays > 0 ? istanbulDateKey(addDays(new Date(), dueDays)) : ''

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Ödevler</h1>
          <p className="text-sm text-muted-foreground">
            {odevler.length > 0 ? `${odevler.length} ödev` : 'Henüz ödev yok'}
          </p>
        </div>
        {canManage && <OdevDialog tenantSlug={slug} groups={groups} subjects={subjects} today={today} defaultDue={defaultDue} showSubject={showSubject} />}
      </div>

      {odevler.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-muted/20 py-16 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground ring-1 ring-border shadow-sm">
            <ClipboardList className="size-6 text-muted-foreground" />
          </span>
          <p className="font-medium">Henüz ödev yok</p>
          <p className="max-w-md text-sm text-muted-foreground">
            {groupTerm.toLocaleLowerCase('tr-TR')}lara ödev oluşturun, teslim tarihlerini takip edin.
          </p>
          {canManage && <OdevDialog tenantSlug={slug} groups={groups} subjects={subjects} today={today} defaultDue={defaultDue} showSubject={showSubject} />}
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border shadow-xs">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40">
                <TableHead>Ödev</TableHead>
                <TableHead className="hidden md:table-cell">{groupTerm}</TableHead>
                {showSubject && <TableHead className="hidden sm:table-cell">Branş</TableHead>}
                <TableHead>Teslim</TableHead>
                {canManage && <TableHead className="w-10" />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {odevler.map((o) => {
                const gecti = showOverdue && o.due_date && o.due_date < today
                return (
                  <TableRow key={o.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div className="min-w-0">
                          <div className="font-medium">{o.title}</div>
                          {o.description && (
                            <div className="max-w-md truncate text-xs text-muted-foreground">{o.description}</div>
                          )}
                        </div>
                        {canManage && (
                          <OdevDialog tenantSlug={slug} groups={groups} subjects={subjects} today={today} defaultDue={defaultDue}
                            showSubject={showSubject} odev={o} trigger="icon" />
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
                      {o.class_groups?.name ?? '—'}
                    </TableCell>
                    {showSubject && (
                      <TableCell className="hidden sm:table-cell text-sm text-muted-foreground">
                        {o.subjects?.name ?? '—'}
                      </TableCell>
                    )}
                    <TableCell>
                      {o.due_date ? (
                        <span className="inline-flex items-center gap-1.5 text-sm">
                          <CalendarClock className={`size-3.5 ${gecti ? 'text-rose-500' : 'text-muted-foreground'}`} />
                          <span className={gecti ? 'text-rose-600 dark:text-rose-400' : ''}>{formatDate(o.due_date)}</span>
                          {gecti && <Badge variant="outline" className="text-[0.6rem] border-rose-500/20 bg-rose-500/10 text-rose-600 dark:text-rose-400">Gecikti</Badge>}
                        </span>
                      ) : (
                        <span className="text-sm text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    {canManage && (
                      <TableCell><OdevSil tenantSlug={slug} odevId={o.id} /></TableCell>
                    )}
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
