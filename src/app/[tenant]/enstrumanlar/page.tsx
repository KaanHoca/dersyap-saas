import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Guitar } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { hasPermission, requireTenantContext, term } from '@/lib/auth/tenant-context'
import { hasFeature } from '@/lib/modules/features'
import { createClient } from '@/lib/supabase/server'
import { formatCurrency, formatDate } from '@/lib/format'
import { istanbulDateKey } from '@/lib/schedule'
import { cn } from '@/lib/utils'
import { DURUM_ETIKETLERI, DURUM_RENKLERI } from './etiketler'
import { EnstrumanDialog, type Enstruman } from './enstruman-dialog'
import { AktifToggle, IadeDialog, KiralaDialog } from './kira-aksiyonlar'

type Kira = {
  id: string
  instrument_id: string
  contract_id: string | null
  starts_on: string
  due_on: string | null
  returned_on: string | null
  deposit_amount: number | null
  deposit_returned: boolean
  status: string
  instruments: { name: string } | null
  students: { full_name: string | null } | null
}

export default async function EnstrumanlarPage({ params }: PageProps<'/[tenant]/enstrumanlar'>) {
  const { tenant: slug } = await params
  const context = await requireTenantContext(slug)
  if (!hasPermission(context, 'instrument_rental.instrument.read')) notFound()

  const canManage = hasPermission(context, 'instrument_rental.instrument.manage')
  const showDeposit = hasFeature(context, 'instrument_rental.deposit')
  const showBilling = hasFeature(context, 'instrument_rental.billing')
  const subjectLabel = term(context, 'subject', 'Branş')

  const supabase = await createClient()
  const [instrumentsRes, rentalsRes, historyRes, subjectsRes, studentsRes] = await Promise.all([
    supabase.from('instruments')
      .select('id, name, subject_id, brand, serial_no, condition, monthly_fee, deposit_amount, notes, is_active')
      .eq('tenant_id', context.tenant.id).order('is_active', { ascending: false }).order('name'),
    supabase.from('instrument_rentals')
      .select('id, instrument_id, contract_id, starts_on, due_on, returned_on, deposit_amount, deposit_returned, status, instruments(name), students(full_name)')
      .eq('tenant_id', context.tenant.id).eq('status', 'active'),
    supabase.from('instrument_rentals')
      .select('id, instrument_id, contract_id, starts_on, due_on, returned_on, deposit_amount, deposit_returned, status, instruments(name), students(full_name)')
      .eq('tenant_id', context.tenant.id).order('starts_on', { ascending: false }).limit(20),
    supabase.from('subjects').select('id, name')
      .eq('tenant_id', context.tenant.id).is('deleted_at', null).order('name'),
    canManage
      ? supabase.from('students').select('id, full_name')
          .eq('tenant_id', context.tenant.id).is('deleted_at', null).order('full_name')
      : Promise.resolve({ data: [] }),
  ])

  const instruments = (instrumentsRes.data ?? []) as Enstruman[]
  const active = (rentalsRes.data ?? []) as unknown as Kira[]
  const history = (historyRes.data ?? []) as unknown as Kira[]
  const subjects = subjectsRes.data ?? []
  const students = (studentsRes.data ?? []).map((s) => ({ id: s.id, full_name: s.full_name ?? '—' }))
  const subjectName = new Map(subjects.map((s) => [s.id, s.name]))
  const rentalOf = new Map(active.map((k) => [k.instrument_id, k]))
  const bugun = istanbulDateKey(new Date())

  const aktifSayisi = instruments.filter((i) => i.is_active).length

  const ekleDialog = (
    <EnstrumanDialog tenantSlug={slug} subjects={subjects} subjectLabel={subjectLabel} showDeposit={showDeposit} />
  )

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Enstrüman Kiralama</h1>
          <p className="text-sm text-muted-foreground">
            {instruments.length > 0 ? `${aktifSayisi} enstrüman · ${active.length} kirada` : 'Henüz enstrüman yok'}
          </p>
        </div>
        {canManage && ekleDialog}
      </div>

      {instruments.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-muted/20 py-16 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground ring-1 ring-border shadow-sm">
            <Guitar className="size-6 text-muted-foreground" />
          </span>
          <p className="font-medium">Henüz enstrüman yok</p>
          <p className="max-w-md text-sm text-muted-foreground">
            Envanterinizi oluşturun; enstrümanları öğrencilere kiralayıp iade takibi yapın.
          </p>
          {canManage && ekleDialog}
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border shadow-xs">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40">
                <TableHead>Enstrüman</TableHead>
                <TableHead className="hidden md:table-cell">{subjectLabel}</TableHead>
                <TableHead>Durum</TableHead>
                <TableHead className="hidden sm:table-cell text-right">Aylık kira</TableHead>
                <TableHead>Kimde</TableHead>
                {canManage && <TableHead className="text-right">İşlem</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {instruments.map((i) => {
                const kira = rentalOf.get(i.id)
                const gecikti = Boolean(kira?.due_on && kira.due_on < bugun)
                return (
                  <TableRow key={i.id} className={cn(!i.is_active && 'opacity-60')}>
                    <TableCell>
                      <div className="font-medium">
                        {i.name}
                        {!i.is_active && (
                          <Badge variant="outline" className="ml-2 text-[0.6rem] text-muted-foreground">Pasif</Badge>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {[i.brand, i.serial_no].filter(Boolean).join(' · ') || '—'}
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
                      {i.subject_id ? subjectName.get(i.subject_id) ?? '—' : '—'}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={cn('text-[0.65rem]', DURUM_RENKLERI[i.condition])}>
                        {DURUM_ETIKETLERI[i.condition] ?? i.condition}
                      </Badge>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell text-right tabular-nums text-sm">
                      {i.monthly_fee !== null ? formatCurrency(i.monthly_fee) : '—'}
                    </TableCell>
                    <TableCell>
                      {kira ? (
                        <div className="flex flex-col items-start gap-0.5">
                          <span className="text-sm">{kira.students?.full_name ?? '—'}</span>
                          <span className="text-xs text-muted-foreground">
                            {kira.due_on ? `teslim ${formatDate(kira.due_on)}` : 'süresiz'}
                          </span>
                          {gecikti && (
                            <Badge variant="outline" className="text-[0.6rem] border-rose-500/20 bg-rose-500/10 text-rose-600 dark:text-rose-400">
                              Gecikti
                            </Badge>
                          )}
                        </div>
                      ) : (
                        <span className="text-sm text-muted-foreground">Boşta</span>
                      )}
                    </TableCell>
                    {canManage && (
                      <TableCell>
                        <div className="flex items-center justify-end gap-1.5">
                          {kira ? (
                            <IadeDialog
                              tenantSlug={slug}
                              kiraId={kira.id}
                              ogrenci={kira.students?.full_name ?? '—'}
                              depozito={kira.deposit_amount ? formatCurrency(kira.deposit_amount) : null}
                              showDeposit={showDeposit}
                            />
                          ) : (
                            i.is_active && i.condition !== 'repair' && (
                              <KiralaDialog
                                tenantSlug={slug}
                                instrument={{ id: i.id, name: i.name, monthly_fee: i.monthly_fee, deposit_amount: i.deposit_amount }}
                                bugun={bugun}
                                students={students}
                                showDeposit={showDeposit}
                                showBilling={showBilling}
                              />
                            )
                          )}
                          <EnstrumanDialog tenantSlug={slug} enstruman={i} subjects={subjects}
                            subjectLabel={subjectLabel} showDeposit={showDeposit} trigger="icon" />
                          {!kira && <AktifToggle tenantSlug={slug} enstrumanId={i.id} aktif={i.is_active} />}
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {history.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-base">Kiralama geçmişi</CardTitle></CardHeader>
          <CardContent className="flex flex-col divide-y">
            {history.map((k) => (
              <div key={k.id} className="flex flex-wrap items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium">{k.instruments?.name ?? '—'}</div>
                  <div className="text-xs text-muted-foreground">
                    {k.students?.full_name ?? '—'} · {formatDate(k.starts_on)}
                    {k.returned_on ? ` – ${formatDate(k.returned_on)}` : k.due_on ? ` – ${formatDate(k.due_on)}` : ''}
                    {showDeposit && k.deposit_amount ? ` · depozito ${formatCurrency(k.deposit_amount)}${k.deposit_returned ? ' (iade edildi)' : ''}` : ''}
                  </div>
                </div>
                {k.contract_id && (
                  <Link href={`/${slug}/sozlesmeler/${k.contract_id}`} className="text-xs text-primary hover:underline">
                    Sözleşme
                  </Link>
                )}
                <Badge variant="outline" className={cn('text-[0.6rem]',
                  k.status === 'active'
                    ? 'border-sky-500/20 bg-sky-500/10 text-sky-600 dark:text-sky-400'
                    : 'text-muted-foreground')}>
                  {k.status === 'active' ? 'Kirada' : 'İade edildi'}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
