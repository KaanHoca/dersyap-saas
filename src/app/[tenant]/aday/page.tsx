import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Phone, UserPlus } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { hasPermission, isModuleEnabled, requireModuleContext } from '@/lib/auth/tenant-context'
import { hasFeature } from '@/lib/modules/features'
import { createClient } from '@/lib/supabase/server'
import { formatPhone, formatDate } from '@/lib/format'
import { leadStatusMeta, LEAD_STATUS_OPTIONS } from '@/lib/leads'
import { moduleSetting } from '@/lib/modules/settings'
import { istanbulDateKey, addDays } from '@/lib/schedule'
import { cn } from '@/lib/utils'
import { AdayDialog, type AdayFormOzellikleri } from './aday-dialog'
import { AdayAksiyonlar } from './aday-aksiyonlar'

type LeadRow = {
  id: string
  full_name: string
  phone: string | null
  email: string | null
  source: string | null
  interested_program: string | null
  assigned_to: string | null
  next_action_at: string | null
  notes: string | null
  status: string
  converted_student_id: string | null
  staff: { full_name: string | null } | null
}

export default async function AdayPage({ params, searchParams }: PageProps<'/[tenant]/aday'>) {
  const { tenant: slug } = await params
  const sp = await searchParams
  const context = await requireModuleContext(slug, 'crm')

  if (!hasPermission(context, 'crm.lead.read')) notFound()

  const durum = typeof sp.durum === 'string' ? sp.durum : ''
  const canManage = hasPermission(context, 'crm.lead.manage')
  const ozellikler: AdayFormOzellikleri = {
    assignment: hasFeature(context, 'crm.assignment'),
    followUp: hasFeature(context, 'crm.follow_up'),
  }
  // Dönüştürme öğrenci kaydı açar: özellik ve Öğrenci modülü birlikte gerekli.
  const canConvert =
    hasPermission(context, 'crm.lead.convert') &&
    hasFeature(context, 'crm.conversion') &&
    isModuleEnabled(context, 'students')
  // Takip ayarı yalnızca takip özelliği açıkken uygulanır.
  const nextDays = ozellikler.followUp
    ? moduleSetting<number>(context, 'crm', 'default_next_action_days')
    : 0
  const defaultNextAction = nextDays > 0 ? istanbulDateKey(addDays(new Date(), nextDays)) : ''

  const supabase = await createClient()
  const [leadsRes, staffRes] = await Promise.all([
    supabase
      .from('leads')
      .select('id, full_name, phone, email, source, interested_program, assigned_to, next_action_at, notes, status, converted_student_id, staff(full_name)')
      .eq('tenant_id', context.tenant.id)
      .is('deleted_at', null)
      .order('created_at', { ascending: false }),
    ozellikler.assignment
      ? supabase
          .from('staff')
          .select('id, full_name')
          .eq('tenant_id', context.tenant.id)
          .is('deleted_at', null)
          .eq('status', 'active')
          .order('full_name')
      : Promise.resolve({ data: [] as { id: string; full_name: string | null }[] }),
  ])

  // Kapalı özelliğin verisi istemciye taşınmaz (silinmez, yalnızca gizlenir).
  const allLeads = ((leadsRes.data ?? []) as unknown as LeadRow[]).map((l) => ({
    ...l,
    assigned_to: ozellikler.assignment ? l.assigned_to : null,
    staff: ozellikler.assignment ? l.staff : null,
    next_action_at: ozellikler.followUp ? l.next_action_at : null,
  }))
  const staffList = (staffRes.data ?? []).map((s) => ({ id: s.id, full_name: s.full_name ?? '—' }))

  // Durum sayıları (filtre çipleri)
  const counts = new Map<string, number>()
  for (const l of allLeads) counts.set(l.status, (counts.get(l.status) ?? 0) + 1)

  const leads = durum ? allLeads.filter((l) => l.status === durum) : allLeads

  const chipHref = (d: string) => `/${slug}/aday${d ? `?durum=${d}` : ''}`

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Aday ve Ön Kayıt</h1>
          <p className="text-sm text-muted-foreground">
            {allLeads.length > 0 ? `${allLeads.length} aday` : 'Henüz aday yok'}
          </p>
        </div>
        {canManage && <AdayDialog tenantSlug={slug} staffList={staffList} defaultNextAction={defaultNextAction} ozellikler={ozellikler} />}
      </div>

      {/* Durum filtresi */}
      <div className="flex flex-wrap gap-1.5">
        <Link
          href={chipHref('')}
          className={cn(
            'rounded-full border px-3 py-1 text-xs transition-colors',
            !durum ? 'border-primary/30 bg-primary/10 text-primary-accent' : 'text-muted-foreground hover:bg-muted',
          )}
        >
          Tümü ({allLeads.length})
        </Link>
        {LEAD_STATUS_OPTIONS.map((o) => (
          <Link
            key={o.value}
            href={chipHref(o.value)}
            className={cn(
              'rounded-full border px-3 py-1 text-xs transition-colors',
              durum === o.value ? 'border-primary/30 bg-primary/10 text-primary-accent' : 'text-muted-foreground hover:bg-muted',
            )}
          >
            {o.label} ({counts.get(o.value) ?? 0})
          </Link>
        ))}
      </div>

      {leads.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-muted/20 py-16 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground ring-1 ring-border shadow-sm">
            <UserPlus className="size-6 text-muted-foreground" />
          </span>
          <p className="font-medium">{durum ? 'Bu durumda aday yok' : 'Henüz aday yok'}</p>
          <p className="max-w-md text-sm text-muted-foreground">
            Aday öğrencileri ekleyin, görüşme sürecini takip edin ve kazandıklarınızı tek tıkla öğrenciye dönüştürün.
          </p>
          {canManage && <AdayDialog tenantSlug={slug} staffList={staffList} defaultNextAction={defaultNextAction} ozellikler={ozellikler} />}
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border shadow-xs">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40">
                <TableHead>Aday</TableHead>
                <TableHead className="hidden md:table-cell">Kaynak / Program</TableHead>
                {ozellikler.assignment && <TableHead className="hidden lg:table-cell">Atanan</TableHead>}
                {ozellikler.followUp && <TableHead className="hidden sm:table-cell">Sonraki</TableHead>}
                <TableHead className="text-right">Durum</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {leads.map((l) => {
                const meta = leadStatusMeta(l.status)
                return (
                  <TableRow key={l.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-medium">{l.full_name}</span>
                            {l.converted_student_id && (
                              <Badge variant="outline" className="text-[0.6rem] text-emerald-600 dark:text-emerald-400 border-emerald-500/20 bg-emerald-500/10">
                                Öğrenci
                              </Badge>
                            )}
                          </div>
                          {l.phone && (
                            <a href={`tel:${l.phone}`} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
                              <Phone className="size-3" />
                              {formatPhone(l.phone)}
                            </a>
                          )}
                        </div>
                        {canManage && (
                          <AdayDialog tenantSlug={slug} staffList={staffList} lead={l} trigger="icon" defaultNextAction={defaultNextAction} ozellikler={ozellikler} />
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
                      {[l.source, l.interested_program].filter(Boolean).join(' · ') || '—'}
                    </TableCell>
                    {ozellikler.assignment && (
                      <TableCell className="hidden lg:table-cell text-sm text-muted-foreground">
                        {l.staff?.full_name ?? '—'}
                      </TableCell>
                    )}
                    {ozellikler.followUp && (
                      <TableCell className="hidden sm:table-cell text-sm text-muted-foreground">
                        {l.next_action_at ? formatDate(l.next_action_at) : '—'}
                      </TableCell>
                    )}
                    <TableCell className="text-right">
                      {canManage ? (
                        <AdayAksiyonlar
                          tenantSlug={slug}
                          adayId={l.id}
                          status={l.status}
                          converted={Boolean(l.converted_student_id)}
                          canConvert={canConvert}
                        />
                      ) : (
                        <Badge variant="outline" className={cn('font-medium', meta.className)}>{meta.label}</Badge>
                      )}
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
