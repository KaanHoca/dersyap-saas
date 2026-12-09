import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CalendarCheck2 } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { hasPermission, requireFeature, requireModuleContext } from '@/lib/auth/tenant-context'
import { formatDate, formatLongDate } from '@/lib/format'
import { formatSessionTime, istanbulDateKey } from '@/lib/schedule'
import { createClient } from '@/lib/supabase/server'
import { TelafiButonu } from '../_ders/ders-islemleri'
import { dersSecenekleri } from '../_ders/secenekler'

const PARTY: Record<string, string> = { student: 'Öğrenci', teacher: 'Öğretmen', institution: 'Kurum' }

/** Telafi hakkı doğmuş, telafisi henüz planlanmamış iptaller. */
export default async function TelafiPage({ params }: PageProps<'/[tenant]/takvim/telafi'>) {
  const { tenant: slug } = await params
  const context = await requireModuleContext(slug, 'scheduling')
  requireFeature(context, 'scheduling.makeup')
  if (!hasPermission(context, 'scheduling.session.manage')) notFound()

  const supabase = await createClient()
  const [{ data }, secenekler] = await Promise.all([
    supabase.rpc('pending_makeups', { p_tenant_id: context.tenant.id }),
    dersSecenekleri(supabase, context),
  ])
  const rows = data ?? []
  const today = istanbulDateKey(new Date())
  const teacherName = new Map(secenekler.teachers.map((t) => [t.id, t.name]))

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-semibold">Telafi Bekleyenler</h1>
        <p className="text-sm text-muted-foreground">
          {rows.length ? `${rows.length} dersin telafisi planlanmadı` : 'Bekleyen telafi yok'}
        </p>
      </div>

      {rows.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-muted/20 py-16 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground shadow-sm ring-1 ring-border">
            <CalendarCheck2 className="size-6" />
          </span>
          <p className="font-medium">Her şey yolunda</p>
          <p className="max-w-md text-sm text-muted-foreground">
            Öğretmen ya da kurum iptallerinde ve zamanında yapılan öğrenci iptallerinde telafi hakkı doğar; burada listelenir.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border shadow-xs">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40">
                <TableHead>Ders</TableHead>
                <TableHead>İptal edilen tarih</TableHead>
                <TableHead className="hidden md:table-cell">İptal eden</TableHead>
                <TableHead>Son telafi</TableHead>
                <TableHead className="text-right">İşlem</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => {
                const late = r.makeup_deadline < today
                return (
                  <TableRow key={r.session_id}>
                    <TableCell>
                      <Link
                        href={r.group_type === 'private' ? `/${slug}/bireysel/${r.class_group_id}` : `/${slug}/gruplar/${r.class_group_id}`}
                        className="font-medium hover:text-primary-accent"
                      >
                        {r.group_name}
                      </Link>
                      <div className="text-xs text-muted-foreground">{r.teacher_id ? teacherName.get(r.teacher_id) : '—'}</div>
                    </TableCell>
                    <TableCell className="text-sm">
                      <Link href={`/${slug}/takvim/${r.session_id}`} className="hover:text-primary-accent">
                        {formatLongDate(r.starts_at)} {formatSessionTime(r.starts_at)}
                      </Link>
                      {r.cancel_reason && <div className="text-xs text-muted-foreground">{r.cancel_reason}</div>}
                    </TableCell>
                    <TableCell className="hidden text-sm md:table-cell">{PARTY[r.cancelled_by_party ?? ''] ?? '—'}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className={late ? 'border-rose-500/20 bg-rose-500/10 text-rose-700' : ''}>
                        {formatDate(r.makeup_deadline)}{late && ' · süre geçti'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <TelafiButonu
                        tenantSlug={slug}
                        ders={{ id: r.session_id, starts_at: r.starts_at, ends_at: r.ends_at, status: 'cancelled', teacher_id: r.teacher_id, classroom_id: null, class_group_id: r.class_group_id }}
                        secenekler={secenekler}
                      />
                    </TableCell>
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
