import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, Layers, Receipt, UserRound } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { ButtonLink } from '@/components/ui/button-link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { hasPermission, requireModuleContext } from '@/lib/auth/tenant-context'
import { hasFeature } from '@/lib/modules/features'
import { createClient } from '@/lib/supabase/server'
import { formatCurrency, formatDate } from '@/lib/format'
import { istanbulDateKey } from '@/lib/schedule'
import {
  contractStatusMeta,
  installmentState,
  INSTALLMENT_STATE_META,
  paymentMethodLabel,
} from '@/lib/finance'
import { cn } from '@/lib/utils'
import { TahsilatDialog } from './tahsilat-dialog'
import { TahsilatSil } from './tahsilat-sil'

export default async function SozlesmeDetayPage({ params }: PageProps<'/[tenant]/sozlesmeler/[sozlesmeId]'>) {
  const { tenant: slug, sozlesmeId } = await params
  const context = await requireModuleContext(slug, 'finance')
  const showDiscount = hasFeature(context, 'finance.discounts')
  const showInstallments = hasFeature(context, 'finance.installments')
  const paymentDetails = hasFeature(context, 'finance.payment_details')
  const overdueTracking = hasFeature(context, 'finance.overdue_tracking')

  if (!hasPermission(context, 'finance.contract.read')) {
    notFound()
  }
  const canPay = hasPermission(context, 'finance.payment.create')
  const canDeletePay = hasPermission(context, 'finance.payment.delete')

  const supabase = await createClient()

  const { data: contract } = await supabase
    .from('fee_contracts')
    .select('id, title, gross_amount, discount_amount, net_amount, installment_count, status, notes, student_id, students(full_name), class_groups(name), guardians(full_name, phone)')
    .eq('id', sozlesmeId)
    .eq('tenant_id', context.tenant.id)
    .is('deleted_at', null)
    .single()

  if (!contract) notFound()

  const [installmentsRes, paymentsRes] = await Promise.all([
    supabase.from('installments').select('id, sequence, due_date, amount, paid_amount').eq('tenant_id', context.tenant.id).eq('contract_id', sozlesmeId).order('sequence'),
    supabase.from('payments').select('id, amount, paid_at, method, reference, installment_id').eq('tenant_id', context.tenant.id).eq('contract_id', sozlesmeId).order('paid_at', { ascending: false }),
  ])

  const installments = installmentsRes.data ?? []
  const payments = paymentsRes.data ?? []
  const currency = context.tenant.currency
  const todayKey = istanbulDateKey(new Date())

  const paid = payments.reduce((s, p) => s + Number(p.amount), 0)
  const remaining = Number(contract.net_amount) - paid
  const meta = contractStatusMeta(contract.status)

  const student = contract.students as unknown as { full_name: string } | null
  const group = contract.class_groups as unknown as { name: string } | null
  const guardian = contract.guardians as unknown as { full_name: string; phone: string | null } | null

  // Açık taksitler (tahsilat dialog'u için)
  const openInstallments = installments
    .filter((i) => Number(i.paid_amount) < Number(i.amount))
    .map((i) => ({
      id: i.id,
      sequence: i.sequence,
      due_date: i.due_date,
      remaining: Number(i.amount) - Number(i.paid_amount),
    }))

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <ButtonLink href={`/${slug}/sozlesmeler`} variant="ghost" size="icon-sm" aria-label="Listeye dön">
            <ArrowLeft className="size-4" />
          </ButtonLink>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold">{student?.full_name ?? '—'}</h1>
              <Badge variant="outline" className={cn('font-medium', meta.className)}>{meta.label}</Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              {contract.title || group?.name || `${contract.installment_count} taksitli sözleşme`}
            </p>
          </div>
        </div>
        {canPay && remaining > 0 && (
          <TahsilatDialog
            tenantSlug={slug}
            contractId={sozlesmeId}
            studentId={contract.student_id}
            currency={currency}
            openInstallments={openInstallments}
            paymentDetails={paymentDetails}
          />
        )}
      </div>

      {/* Özet */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Card><CardContent className="p-4">
          <div className="text-xs text-muted-foreground">Net tutar</div>
          <div className="mt-1 text-xl font-semibold tabular-nums">{formatCurrency(contract.net_amount, currency)}</div>
          {showDiscount && Number(contract.discount_amount) > 0 && (
            <div className="text-xs text-muted-foreground">İndirim: {formatCurrency(contract.discount_amount, currency)}</div>
          )}
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <div className="text-xs text-muted-foreground">Tahsil edilen</div>
          <div className="mt-1 text-xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">{formatCurrency(paid, currency)}</div>
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <div className="text-xs text-muted-foreground">Kalan</div>
          <div className={cn('mt-1 text-xl font-semibold tabular-nums', remaining > 0 ? 'text-foreground' : 'text-emerald-600 dark:text-emerald-400')}>
            {formatCurrency(remaining, currency)}
          </div>
        </CardContent></Card>
      </div>

      {/* Taksitler */}
      <Card>
        <CardHeader><CardTitle className="text-base">Taksitler</CardTitle></CardHeader>
        <CardContent className="p-0 sm:p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40">
                  <TableHead className="w-12">{showInstallments ? '#' : ''}</TableHead>
                  <TableHead>Vade</TableHead>
                  <TableHead className="text-right">Tutar</TableHead>
                  <TableHead className="text-right">Ödenen</TableHead>
                  <TableHead className="text-right">Durum</TableHead>
                  {canPay && <TableHead className="w-28"></TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {installments.map((i) => {
                  const durum = installmentState(Number(i.amount), Number(i.paid_amount), i.due_date, todayKey)
                  // Gecikme takibi kapalıyken vadesi geçmiş taksit gecikme olarak vurgulanmaz.
                  const st = !overdueTracking && durum === 'overdue'
                    ? (Number(i.paid_amount) > 0 ? 'partial' : 'upcoming')
                    : durum
                  const sm = INSTALLMENT_STATE_META[st]
                  const rem = Number(i.amount) - Number(i.paid_amount)
                  return (
                    <TableRow key={i.id}>
                      <TableCell className="tabular-nums text-muted-foreground">{i.sequence}</TableCell>
                      <TableCell>{formatDate(i.due_date)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatCurrency(i.amount, currency)}</TableCell>
                      <TableCell className="text-right tabular-nums text-muted-foreground">{formatCurrency(i.paid_amount, currency)}</TableCell>
                      <TableCell className={cn('text-right text-sm font-medium', sm.className)}>{sm.label}</TableCell>
                      {canPay && (
                        <TableCell className="text-right">
                          {rem > 0 && (
                            <TahsilatDialog
                              tenantSlug={slug}
                              contractId={sozlesmeId}
                              studentId={contract.student_id}
                              currency={currency}
                              openInstallments={openInstallments}
                              paymentDetails={paymentDetails}
                              presetInstallmentId={i.id}
                              presetAmount={rem}
                              label="Öde"
                            />
                          )}
                        </TableCell>
                      )}
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Tahsilat geçmişi */}
      <Card>
        <CardHeader><CardTitle className="text-base">Tahsilat geçmişi</CardTitle></CardHeader>
        <CardContent>
          {payments.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">Henüz tahsilat yok.</p>
          ) : (
            <ul className="flex flex-col divide-y">
              {payments.map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                  <span className="flex size-8 items-center justify-center rounded-md bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                    <Receipt className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium tabular-nums">{formatCurrency(p.amount, currency)}</div>
                    <div className="text-xs text-muted-foreground">
                      {formatDate(p.paid_at)}
                      {paymentDetails && ` · ${paymentMethodLabel(p.method)}`}
                      {paymentDetails && p.reference ? ` · ${p.reference}` : ''}
                    </div>
                  </div>
                  {canDeletePay && <TahsilatSil tenantSlug={slug} contractId={sozlesmeId} paymentId={p.id} />}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Bağlantılar */}
      <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
        {group && (
          <span className="inline-flex items-center gap-1.5"><Layers className="size-3.5" />{group.name}</span>
        )}
        {guardian && (
          <span className="inline-flex items-center gap-1.5"><UserRound className="size-3.5" />{guardian.full_name}</span>
        )}
        <Link href={`/${slug}/ogrenciler/${contract.student_id}`} className="font-medium text-primary-accent underline underline-offset-4">
          Öğrenci kartı
        </Link>
      </div>
    </div>
  )
}
