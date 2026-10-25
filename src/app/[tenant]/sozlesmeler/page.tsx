import Link from 'next/link'
import { notFound } from 'next/navigation'
import { FileText } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { hasPermission, requireModuleContext } from '@/lib/auth/tenant-context'
import { hasFeature } from '@/lib/modules/features'
import { createClient } from '@/lib/supabase/server'
import { formatCurrency } from '@/lib/format'
import { contractStatusMeta } from '@/lib/finance'
import { cn } from '@/lib/utils'
import { SozlesmeDialog } from './sozlesme-dialog'

type Contract = {
  id: string
  title: string | null
  net_amount: number
  status: string
  installment_count: number
  students: { full_name: string } | null
  class_groups: { name: string } | null
  paid: number
}

export default async function SozlesmelerPage({ params }: PageProps<'/[tenant]/sozlesmeler'>) {
  const { tenant: slug } = await params
  const context = await requireModuleContext(slug, 'finance')

  if (!hasPermission(context, 'finance.contract.read')) {
    notFound()
  }
  const canManage = hasPermission(context, 'finance.contract.manage')

  const supabase = await createClient()
  const { data } = await supabase
    .from('fee_contracts')
    .select('id, title, net_amount, status, installment_count, students(full_name), class_groups(name), payments(amount)')
    .eq('tenant_id', context.tenant.id)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })

  const contracts: Contract[] = (data ?? []).map((c) => ({
    ...c,
    students: c.students as unknown as { full_name: string } | null,
    class_groups: c.class_groups as unknown as { name: string } | null,
    paid: ((c.payments as unknown as Array<{ amount: number }>) ?? []).reduce((sum, p) => sum + Number(p.amount), 0),
  }))

  const currency = context.tenant.currency
  const ozellikler = {
    installments: hasFeature(context, 'finance.installments'),
    discounts: hasFeature(context, 'finance.discounts'),
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Sözleşmeler</h1>
          <p className="text-sm text-muted-foreground">
            {contracts.length > 0 ? `${contracts.length} sözleşme` : 'Henüz sözleşme yok'}
          </p>
        </div>
        {canManage && (
          <SozlesmeDialog tenantSlug={slug} tenantId={context.tenant.id} currency={currency} ozellikler={ozellikler} />
        )}
      </div>

      {contracts.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-muted/20 py-16 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground ring-1 ring-border shadow-sm">
            <FileText className="size-6 text-muted-foreground" />
          </span>
          <p className="font-medium">Henüz ücret sözleşmesi yok</p>
          <p className="max-w-md text-sm text-muted-foreground">
            Öğrenci için ücret ve taksit planı tanımlayın; tahsilatlar buradan takip edilir.
          </p>
          {canManage && <SozlesmeDialog tenantSlug={slug} tenantId={context.tenant.id} currency={currency} ozellikler={ozellikler} />}
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {contracts.map((c) => {
            const meta = contractStatusMeta(c.status)
            const remaining = Number(c.net_amount) - c.paid
            const ratio = Number(c.net_amount) > 0 ? Math.min(100, (c.paid / Number(c.net_amount)) * 100) : 0
            return (
              <Link key={c.id} href={`/${slug}/sozlesmeler/${c.id}`}>
                <Card className="h-full transition-colors hover:border-primary/40">
                  <CardContent className="flex flex-col gap-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate font-medium">{c.students?.full_name ?? '—'}</div>
                        <div className="truncate text-xs text-muted-foreground">
                          {c.title || c.class_groups?.name || `${c.installment_count} taksit`}
                        </div>
                      </div>
                      <Badge variant="outline" className={cn('shrink-0 font-medium', meta.className)}>
                        {meta.label}
                      </Badge>
                    </div>

                    <div>
                      <div className="mb-1 flex items-baseline justify-between text-sm">
                        <span className="font-medium">{formatCurrency(c.paid, currency)}</span>
                        <span className="text-xs text-muted-foreground">/ {formatCurrency(c.net_amount, currency)}</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full bg-primary" style={{ width: `${ratio}%` }} />
                      </div>
                      {remaining > 0 && (
                        <div className="mt-1 text-xs text-muted-foreground">
                          Kalan: {formatCurrency(remaining, currency)}
                        </div>
                      )}
                    </div>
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
