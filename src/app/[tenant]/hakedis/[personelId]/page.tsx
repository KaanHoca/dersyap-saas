import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { ButtonLink } from '@/components/ui/button-link'
import {
  Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { hasPermission, requireModuleContext } from '@/lib/auth/tenant-context'
import { hasFeature } from '@/lib/modules/features'
import { moduleSetting } from '@/lib/modules/settings'
import { createClient } from '@/lib/supabase/server'
import { formatCurrency, formatDateTime } from '@/lib/format'
import { istanbulDateKey } from '@/lib/schedule'
import { rateTypeLabel, rateTypeUnit } from '@/lib/payroll'
import { AySecici } from '../ay-secici'

const KIND_LABELS: Record<string, string> = {
  completed: 'Yapıldı',
  no_show: 'Öğrenci gelmedi',
  late_cancel: 'Geç iptal',
  scheduled: 'Planlı',
}

function monthBounds(ay: string): { start: string; end: string } {
  const [y, m] = ay.split('-').map(Number)
  const last = new Date(y!, m!, 0).getDate()
  return { start: `${ay}-01`, end: `${ay}-${String(last).padStart(2, '0')}` }
}

export default async function HakedisDokumPage({
  params, searchParams,
}: PageProps<'/[tenant]/hakedis/[personelId]'>) {
  const { tenant: slug, personelId } = await params
  const sp = await searchParams
  const context = await requireModuleContext(slug, 'payroll')
  if (!hasPermission(context, 'payroll.earning.read')) notFound()
  if (!hasFeature(context, 'payroll.session_details')) notFound()

  const ay = typeof sp.ay === 'string' && /^\d{4}-\d{2}$/.test(sp.ay) ? sp.ay : istanbulDateKey(new Date()).slice(0, 7)
  const { start, end } = monthBounds(ay)
  const includeScheduled = moduleSetting<boolean>(context, 'payroll', 'count_scheduled')

  const supabase = await createClient()
  const { data: personel } = await supabase
    .from('staff')
    .select('id, full_name')
    .eq('id', personelId)
    .eq('tenant_id', context.tenant.id)
    .is('deleted_at', null)
    .maybeSingle()
  if (!personel) notFound()

  const { data } = await supabase.rpc('payroll_session_details', {
    p_tenant_id: context.tenant.id,
    p_staff_id: personel.id,
    p_start: start,
    p_end: end,
    p_include_scheduled: includeScheduled,
  })
  const satirlar = data ?? []
  const toplam = satirlar.reduce((s, r) => s + Number(r.line_amount ?? 0), 0)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <ButtonLink href={`/${slug}/hakedis?ay=${ay}`} variant="ghost" size="icon-sm" aria-label="Geri">
            <ArrowLeft className="size-4" />
          </ButtonLink>
          <div>
            <h1 className="text-2xl font-semibold">{personel.full_name} — hak ediş dökümü</h1>
            <p className="text-sm text-muted-foreground">Ders ders uygulanan oran ve tutar.</p>
          </div>
        </div>
        <AySecici value={ay} />
      </div>

      {satirlar.length === 0 ? (
        <div className="rounded-xl border border-dashed bg-muted/20 py-16 text-center text-sm text-muted-foreground">
          Bu dönemde hak edişe yansıyan ders yok.
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border shadow-xs">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40">
                <TableHead>Tarih</TableHead>
                <TableHead>Grup</TableHead>
                <TableHead className="hidden sm:table-cell text-center">Süre</TableHead>
                <TableHead>Durum</TableHead>
                <TableHead className="hidden md:table-cell">Uygulanan oran</TableHead>
                <TableHead className="text-right">Tutar</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {satirlar.map((r) => (
                <TableRow key={r.session_id}>
                  <TableCell className="whitespace-nowrap text-sm">{formatDateTime(r.starts_at)}</TableCell>
                  <TableCell className="font-medium">{r.group_name}</TableCell>
                  <TableCell className="hidden sm:table-cell text-center tabular-nums text-sm text-muted-foreground">{r.minutes} dk</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-[0.65rem]">{KIND_LABELS[r.kind] ?? r.kind}</Badge>
                  </TableCell>
                  <TableCell className="hidden md:table-cell text-sm">
                    {formatCurrency(Number(r.rate_amount ?? 0), context.tenant.currency)}
                    <span className="text-xs text-muted-foreground"> {rateTypeUnit(r.rate_type)} · {rateTypeLabel(r.rate_type)}</span>
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">
                    {formatCurrency(Number(r.line_amount ?? 0), context.tenant.currency)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell colSpan={5} className="text-right font-medium">Toplam</TableCell>
                <TableCell className="text-right font-semibold tabular-nums">{formatCurrency(toplam, context.tenant.currency)}</TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        </div>
      )}
    </div>
  )
}
