import { notFound } from 'next/navigation'
import { CheckCircle2, Package, Receipt } from 'lucide-react'

import { ButtonLink } from '@/components/ui/button-link'
import { Card, CardContent } from '@/components/ui/card'
import { hasPermission, requireTenantContext } from '@/lib/auth/tenant-context'
import { createClient } from '@/lib/supabase/server'
import { formatCurrency, formatDate } from '@/lib/format'

export const metadata = { title: 'Sipariş Tamamlandı' }

export default async function SiparisTamamPage({ params }: PageProps<'/[tenant]/satin-al/tamamlandi/[orderId]'>) {
  const { tenant: slug, orderId } = await params
  const context = await requireTenantContext(slug)
  if (!hasPermission(context, 'core.module.manage')) notFound()

  const supabase = await createClient()
  const [orderRes, itemsRes] = await Promise.all([
    supabase.from('orders')
      .select('id, order_no, plan_code, billing_cycle, status, subtotal, tax_amount, total, currency, billing, created_at')
      .eq('id', orderId).eq('tenant_id', context.tenant.id).single(),
    supabase.from('order_items')
      .select('kind, name, unit_price, line_total')
      .eq('order_id', orderId).eq('tenant_id', context.tenant.id),
  ])

  const order = orderRes.data
  if (!order) notFound()
  const items = itemsRes.data ?? []
  const billing = (order.billing ?? {}) as Record<string, string>
  const cur = order.currency || context.tenant.currency

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 py-6">
      {/* Başarı başlığı */}
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="size-8" />
        </span>
        <div>
          <h1 className="text-2xl font-semibold">Siparişiniz tamamlandı</h1>
          <p className="text-sm text-muted-foreground">
            Aboneliğiniz etkinleştirildi. Sipariş no: <span className="font-medium text-foreground">{order.order_no}</span>
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/5 px-3 py-1 text-xs text-amber-700 dark:text-amber-300">
          Demo ödeme — gerçek tahsilat yapılmadı
        </span>
      </div>

      {/* Fiş */}
      <Card>
        <CardContent className="p-0">
          <div className="flex items-center justify-between border-b p-4">
            <div className="flex items-center gap-2 font-medium"><Receipt className="size-4 text-muted-foreground" />Sipariş özeti</div>
            <span className="text-xs text-muted-foreground">{formatDate(order.created_at)}</span>
          </div>
          <table className="w-full text-sm">
            <tbody className="divide-y">
              {items.map((it, i) => (
                <tr key={i}>
                  <td className="p-4">
                    <div className="font-medium">{it.name}</div>
                    <div className="text-xs text-muted-foreground">{it.kind === 'plan' ? 'Plan' : 'Eklenti'}</div>
                  </td>
                  <td className="p-4 text-right tabular-nums">{formatCurrency(Number(it.line_total), cur)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t bg-muted/30">
              <tr><td className="px-4 py-2 text-muted-foreground">Ara toplam</td><td className="px-4 py-2 text-right tabular-nums">{formatCurrency(Number(order.subtotal), cur)}</td></tr>
              <tr><td className="px-4 py-2 text-muted-foreground">KDV (%20)</td><td className="px-4 py-2 text-right tabular-nums">{formatCurrency(Number(order.tax_amount), cur)}</td></tr>
              <tr className="font-semibold"><td className="px-4 py-3">Toplam</td><td className="px-4 py-3 text-right tabular-nums">{formatCurrency(Number(order.total), cur)}</td></tr>
            </tfoot>
          </table>
        </CardContent>
      </Card>

      {/* Fatura bilgisi */}
      {billing.name && (
        <Card>
          <CardContent className="p-4 text-sm">
            <div className="mb-1 font-medium">Fatura bilgisi</div>
            <div className="text-muted-foreground">
              {billing.name}{billing.tax_number ? ` · VN: ${billing.tax_number}` : ''}{billing.email ? ` · ${billing.email}` : ''}
              {[billing.address, billing.district, billing.city].filter(Boolean).length > 0 && (
                <div>{[billing.address, billing.district, billing.city].filter(Boolean).join(', ')}</div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-wrap justify-center gap-3">
        <ButtonLink href={`/${slug}`}><Package className="size-4" />Panele dön</ButtonLink>
        <ButtonLink href={`/${slug}/ayarlar/moduller`} variant="outline">Modülleri yönet</ButtonLink>
      </div>
    </div>
  )
}
