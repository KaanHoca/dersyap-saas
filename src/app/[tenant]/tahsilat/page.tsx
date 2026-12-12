import Link from 'next/link'
import { notFound } from 'next/navigation'
import { AlertTriangle, ArrowUpRight, CalendarClock, GraduationCap, Receipt, TrendingUp, Wallet } from 'lucide-react'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { hasPermission, isModuleEnabled, requireModuleContext } from '@/lib/auth/tenant-context'
import { hasFeature } from '@/lib/modules/features'
import { createClient } from '@/lib/supabase/server'
import { formatCurrency, formatDate } from '@/lib/format'
import { istanbulDateKey } from '@/lib/schedule'
import { paymentMethodLabel } from '@/lib/finance'
import { cn } from '@/lib/utils'

type Summary = {
  total_billed: number
  total_collected: number
  overdue_amount: number
  overdue_count: number
  month_collected: number
  lesson_unpaid_amount?: number
  lesson_unpaid_count?: number
  lesson_unpaid_students?: number
}

export default async function TahsilatPage({ params }: PageProps<'/[tenant]/tahsilat'>) {
  const { tenant: slug } = await params
  const context = await requireModuleContext(slug, 'finance')

  if (!hasPermission(context, 'finance.payment.read')) {
    notFound()
  }

  const supabase = await createClient()
  const currency = context.tenant.currency
  const todayKey = istanbulDateKey(new Date())
  const overdueTracking = hasFeature(context, 'finance.overdue_tracking')
  const paymentDetails = hasFeature(context, 'finance.payment_details')
  const dersBasi = isModuleEnabled(context, 'lesson_packages') && hasFeature(context, 'lesson_packages.pay_per_lesson')

  const [summaryRes, overdueRes, recentRes] = await Promise.all([
    supabase.rpc('get_finance_summary', { p_tenant_id: context.tenant.id }),
    // Vadesi geçmiş taksitler (paid<amount JS'te filtrelenir). Gecikme takibi
    // kapalıysa hiç sorgulanmaz.
    overdueTracking
      ? supabase
          .from('installments')
          .select('id, sequence, due_date, amount, paid_amount, contract_id, fee_contracts(student_id, students(full_name))')
          .eq('tenant_id', context.tenant.id)
          .lt('due_date', todayKey)
          .order('due_date')
          .limit(50)
      : Promise.resolve({ data: null }),
    supabase
      .from('payments')
      .select('id, amount, paid_at, method, contract_id, student_id, lesson_count, students(full_name), class_groups(name)')
      .eq('tenant_id', context.tenant.id)
      .order('paid_at', { ascending: false })
      .limit(15),
  ])

  const summary = (summaryRes.data ?? {}) as Summary
  const overdue = (overdueRes.data ?? [])
    .filter((i) => Number(i.paid_amount) < Number(i.amount))
    .map((i) => ({
      id: i.id,
      sequence: i.sequence,
      due_date: i.due_date,
      remaining: Number(i.amount) - Number(i.paid_amount),
      contractId: i.contract_id,
      studentName: ((i.fee_contracts as unknown as { students: { full_name: string } | null } | null)?.students?.full_name) ?? '—',
    }))
  const recent = (recentRes.data ?? []).map((p) => ({
    ...p,
    studentName: (p.students as unknown as { full_name: string } | null)?.full_name ?? '—',
    groupName: (p.class_groups as unknown as { name: string } | null)?.name ?? null,
    // Ders ödemesi sözleşmesizdir; öğrencinin sayfasına gider.
    href: p.contract_id
      ? `/${slug}/sozlesmeler/${p.contract_id}`
      : p.student_id ? `/${slug}/ogrenciler/${p.student_id}` : null,
  }))

  const collectionRate = summary.total_billed > 0
    ? Math.round((summary.total_collected / summary.total_billed) * 100)
    : 0

  type Tile = { label: string; value: string; icon: typeof Wallet; tone?: string; hint?: string; href?: string }
  const tiles: Tile[] = [
    { label: 'Bu ay tahsilat', value: formatCurrency(summary.month_collected, currency), icon: TrendingUp, tone: 'text-emerald-600 dark:text-emerald-400' },
    { label: 'Toplam tahsilat', value: formatCurrency(summary.total_collected, currency), icon: Wallet, hint: `%${collectionRate} tahsil edildi` },
    ...(overdueTracking
      ? [{ label: 'Gecikmiş alacak', value: formatCurrency(summary.overdue_amount, currency), icon: AlertTriangle, tone: summary.overdue_amount > 0 ? 'text-rose-600 dark:text-rose-400' : undefined, hint: summary.overdue_count > 0 ? `${summary.overdue_count} taksit` : 'Yok' }]
      : []),
    ...(dersBasi
      ? [{
          label: 'Ödenmemiş dersler',
          value: formatCurrency(summary.lesson_unpaid_amount ?? 0, currency),
          icon: GraduationCap,
          tone: (summary.lesson_unpaid_count ?? 0) > 0 ? 'text-rose-600 dark:text-rose-400' : undefined,
          hint: (summary.lesson_unpaid_count ?? 0) > 0
            ? `${summary.lesson_unpaid_count} ders · ${summary.lesson_unpaid_students} öğrenci`
            : 'Yok',
          href: `/${slug}/paketler/ders-basi`,
        }]
      : []),
    { label: 'Toplam tahakkuk', value: formatCurrency(summary.total_billed, currency), icon: Receipt },
  ]

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Tahsilat</h1>
          <p className="text-sm text-muted-foreground">Mali özet ve alacak takibi</p>
        </div>
        <Link href={`/${slug}/sozlesmeler`} className="inline-flex items-center gap-1 text-sm font-medium text-primary-accent underline-offset-4 hover:underline">
          Sözleşmeler <ArrowUpRight className="size-3.5" />
        </Link>
      </div>

      {/* Özet kartları */}
      <div className={cn('grid gap-3 sm:grid-cols-2', tiles.length >= 5 ? 'lg:grid-cols-5' : tiles.length === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3')}>
        {tiles.map((t) => {
          const kart = (
          <Card key={t.label} className={t.href ? 'h-full transition-colors hover:border-primary/40' : undefined}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{t.label}</CardTitle>
              <t.icon className={cn('size-4 text-muted-foreground', t.tone)} />
            </CardHeader>
            <CardContent>
              <div className={cn('text-xl font-semibold tabular-nums', t.tone)}>{t.value}</div>
              {t.hint && <p className="mt-1 text-xs text-muted-foreground">{t.hint}</p>}
            </CardContent>
          </Card>
          )
          return t.href ? <Link key={t.label} href={t.href}>{kart}</Link> : kart
        })}
      </div>

      <div className={cn('grid gap-5', overdueTracking && 'lg:grid-cols-2')}>
        {/* Gecikmiş alacaklar */}
        {overdueTracking && (
          <section className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="size-4 text-rose-500" />
              <h2 className="text-sm font-medium">Gecikmiş alacaklar</h2>
            </div>
            {overdue.length === 0 ? (
              <div className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
                Gecikmiş alacak yok. 👍
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {overdue.map((o) => (
                  <Link key={o.id} href={`/${slug}/sozlesmeler/${o.contractId}`}>
                    <Card className="transition-colors hover:border-primary/40">
                      <CardContent className="flex items-center justify-between gap-3 p-3">
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium">{o.studentName}</div>
                          <div className="flex items-center gap-1 text-xs text-muted-foreground">
                            <CalendarClock className="size-3" />
                            {o.sequence}. taksit · vade {formatDate(o.due_date)}
                          </div>
                        </div>
                        <span className="shrink-0 text-sm font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                          {formatCurrency(o.remaining, currency)}
                        </span>
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Son tahsilatlar */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <Receipt className="size-4 text-muted-foreground" />
            <h2 className="text-sm font-medium">Son tahsilatlar</h2>
          </div>
          {recent.length === 0 ? (
            <div className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
              Henüz tahsilat yok.
            </div>
          ) : (
            <Card>
              <CardContent className="p-2">
                <ul className="flex flex-col divide-y">
                  {recent.map((p) => (
                    <li key={p.id} className="flex items-center gap-3 p-2">
                      <div className="min-w-0 flex-1">
                        {p.href ? (
                          <Link href={p.href} className="truncate text-sm font-medium hover:text-primary-accent">
                            {p.studentName}
                          </Link>
                        ) : <span className="truncate text-sm font-medium">{p.studentName}</span>}
                        <div className="text-xs text-muted-foreground">
                          {formatDate(p.paid_at)}
                          {p.lesson_count ? ` · ${p.groupName ? `${p.groupName}, ` : ''}${p.lesson_count} ders` : ''}
                          {paymentDetails && ` · ${paymentMethodLabel(p.method)}`}
                        </div>
                      </div>
                      <span className="shrink-0 text-sm font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                        {formatCurrency(p.amount, currency)}
                      </span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </section>
      </div>
    </div>
  )
}
