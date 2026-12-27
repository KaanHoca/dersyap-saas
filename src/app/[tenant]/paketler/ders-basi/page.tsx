import Link from 'next/link'
import { notFound } from 'next/navigation'
import { AlertCircle, ArrowLeft, Search } from 'lucide-react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { hasPermission, isModuleEnabled, requireFeature, requireTenantContext } from '@/lib/auth/tenant-context'
import type { DersHesabi } from '@/lib/ders-hesabi'
import { formatCurrency, formatDate } from '@/lib/format'
import { hasFeature } from '@/lib/modules/features'
import { istanbulDateKey } from '@/lib/schedule'
import { createClient } from '@/lib/supabase/server'
import { cn } from '@/lib/utils'
import { DersHesabiDialog } from './ders-hesabi-dialog'

const FILTRELER = [
  { value: 'borclu', label: 'Ödenmemiş dersi olanlar' },
  { value: 'pesin', label: 'Peşin ödeyenler' },
  { value: 'tum', label: 'Tümü' },
] as const

export default async function DersHesaplariPage({ params, searchParams }: PageProps<'/[tenant]/paketler/ders-basi'>) {
  const { tenant: slug } = await params
  const sp = await searchParams
  const context = await requireTenantContext(slug)
  requireFeature(context, 'lesson_packages.pay_per_lesson')
  if (!isModuleEnabled(context, 'finance') || !hasPermission(context, 'finance.payment.read')) notFound()

  const canPay = hasPermission(context, 'finance.payment.create')
  const canSetFee = hasPermission(context, 'core.module.manage')
  const canDelete = hasPermission(context, 'finance.payment.delete')
  const paymentDetails = hasFeature(context, 'finance.payment_details')
  const currency = context.tenant.currency
  const today = istanbulDateKey(new Date())

  const filtre = FILTRELER.find((f) => f.value === sp.durum)?.value ?? 'borclu'
  const q = (typeof sp.q === 'string' ? sp.q : '').trim()

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('lesson_accounts', { p_tenant_id: context.tenant.id })
  const tumu = (data ?? []) as DersHesabi[]

  const toplamBorc = tumu.reduce((t, h) => t + Number(h.unpaid_amount), 0)
  const borcluOgrenci = new Set(tumu.filter((h) => h.unpaid_count > 0).map((h) => h.student_id)).size
  const toplamPesin = tumu.reduce((t, h) => t + h.prepaid_count, 0)
  const ucretsiz = tumu.filter((h) => h.fee === null)

  const qLower = q.toLocaleLowerCase('tr-TR')
  const satirlar = tumu.filter((h) =>
    (filtre === 'tum' || (filtre === 'borclu' ? h.unpaid_count > 0 : h.prepaid_count > 0))
    && (!qLower || h.student_name.toLocaleLowerCase('tr-TR').includes(qLower)
      || h.group_name.toLocaleLowerCase('tr-TR').includes(qLower)))

  const href = (d: string) => {
    const p = new URLSearchParams()
    if (d !== 'borclu') p.set('durum', d)
    if (q) p.set('q', q)
    const s = p.toString()
    return `/${slug}/paketler/ders-basi${s ? `?${s}` : ''}`
  }

  const ozet = [
    { label: 'Ödenmemiş ders tutarı', value: formatCurrency(toplamBorc, currency), tone: toplamBorc > 0 ? 'text-rose-600 dark:text-rose-400' : undefined },
    { label: 'Ödenmemiş dersi olan öğrenci', value: String(borcluOgrenci) },
    { label: 'Peşin ödenmiş ders', value: String(toplamPesin), tone: toplamPesin > 0 ? 'text-emerald-600 dark:text-emerald-400' : undefined },
  ]

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Ders hesapları</h1>
          <p className="text-sm text-muted-foreground">
            Dersler yapıldıkça hesaba yazılır; veli istediği kadar dersi, dilerse önden öder.
          </p>
        </div>
        <Link href={`/${slug}/paketler`} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" />Ders paketleri
        </Link>
      </div>

      {error && (
        <Alert variant="destructive"><AlertCircle /><AlertDescription>Ders hesapları alınamadı.</AlertDescription></Alert>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        {ozet.map((o) => (
          <Card key={o.label}>
            <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">{o.label}</CardTitle></CardHeader>
            <CardContent><div className={cn('text-xl font-semibold tabular-nums', o.tone)}>{o.value}</div></CardContent>
          </Card>
        ))}
      </div>

      {ucretsiz.length > 0 && (
        <Alert>
          <AlertCircle />
          <AlertDescription>
            <p>
              {ucretsiz.length} derste ders ücreti tanımlı değil:{' '}
              {ucretsiz.slice(0, 3).map((h, i) => (
                <span key={`${h.student_id}-${h.class_group_id}`}>
                  {i > 0 && ', '}
                  <Link
                    href={h.group_type === 'private' ? `/${slug}/bireysel/${h.class_group_id}` : `/${slug}/gruplar/${h.class_group_id}`}
                    className="font-medium underline underline-offset-4"
                  >
                    {h.group_name}
                  </Link>
                </span>
              ))}
              {ucretsiz.length > 3 ? '…' : ''}. Bu derslerin tutarı hesaplanamaz.
            </p>
            {canSetFee ? (
              <p className="mt-1">
                Tüm dersler için tek ücret:{' '}
                <Link href={`/${slug}/ayarlar/moduller`} className="font-medium underline underline-offset-4">
                  Ayarlar → Modüller → Ders paketleri
                </Link>{' '}
                içinde &quot;Standart ders ücreti&quot;. Bireysel derse özel ücret için dersin adına tıklayıp kalemle düzenleyin.
              </p>
            ) : (
              <p className="mt-1">Ücreti kurum yöneticiniz Ayarlar&apos;dan ya da dersin sayfasından girebilir.</p>
            )}
          </AlertDescription>
        </Alert>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {FILTRELER.map((f) => (
            <Link
              key={f.value}
              href={href(f.value)}
              className={cn(
                'rounded-full border px-3 py-1 text-sm transition-colors hover:border-primary/50',
                filtre === f.value && 'border-primary bg-primary/10 text-primary-accent',
              )}
            >
              {f.label}
            </Link>
          ))}
        </div>
        <form method="get" className="flex items-center gap-2">
          {filtre !== 'borclu' && <input type="hidden" name="durum" value={filtre} />}
          <Input name="q" defaultValue={q} placeholder="Öğrenci ya da ders ara" className="w-56" />
          <Button type="submit" variant="outline" size="icon" aria-label="Ara"><Search className="size-4" /></Button>
        </form>
      </div>

      {satirlar.length === 0 ? (
        <div className="rounded-xl p-8 text-center text-sm text-muted-foreground neu-inset-sm">
          {tumu.length === 0
            ? 'Henüz ders başı ücretli öğrenci yok. Bireysel derse yerleştirilen öğrenciler burada görünür.'
            : filtre === 'borclu' ? 'Ödenmemiş dersi olan öğrenci yok.' : 'Bu süzgece uyan kayıt yok.'}
        </div>
      ) : (
        <div className="rounded-xl shadow-xs">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Öğrenci</TableHead>
                <TableHead>Ders</TableHead>
                <TableHead className="text-right">Ders ücreti</TableHead>
                <TableHead className="text-right">Yapılan</TableHead>
                <TableHead className="text-right">Ödenmemiş</TableHead>
                <TableHead className="text-right">Peşin</TableHead>
                <TableHead>Son ödeme</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {satirlar.map((h) => (
                <TableRow key={`${h.student_id}_${h.class_group_id}`}>
                  <TableCell>
                    <Link href={`/${slug}/ogrenciler/${h.student_id}`} className="font-medium hover:underline">{h.student_name}</Link>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{h.group_name}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {h.fee !== null ? formatCurrency(h.fee, currency) : <span className="text-amber-600 dark:text-amber-400">tanımsız</span>}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{h.lessons_done}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {h.unpaid_count > 0 ? (
                      <span className="font-medium text-rose-600 dark:text-rose-400">
                        {h.unpaid_count} ders{Number(h.unpaid_amount) > 0 ? ` · ${formatCurrency(h.unpaid_amount, currency)}` : ''}
                      </span>
                    ) : <span className="text-muted-foreground">—</span>}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {h.prepaid_count > 0
                      ? <span className="text-emerald-600 dark:text-emerald-400">{h.prepaid_count} ders</span>
                      : <span className="text-muted-foreground">—</span>}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{h.last_paid_at ? formatDate(h.last_paid_at) : '—'}</TableCell>
                  <TableCell className="text-right">
                    <DersHesabiDialog
                      tenantSlug={slug}
                      ogrenciId={h.student_id}
                      grupId={h.class_group_id}
                      baslik={`${h.student_name} · ${h.group_name}`}
                      currency={currency}
                      today={today}
                      canPay={canPay}
                      canDelete={canDelete}
                      paymentDetails={paymentDetails}
                      label={canPay ? 'Ödeme al' : 'Hesap'}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
