import Link from 'next/link'
import { notFound } from 'next/navigation'
import { FileText, Package } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { ButtonLink } from '@/components/ui/button-link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { hasPermission, isModuleEnabled, requireTenantContext, term } from '@/lib/auth/tenant-context'
import { formatCurrency, formatDate } from '@/lib/format'
import { hasFeature } from '@/lib/modules/features'
import { moduleSetting } from '@/lib/modules/settings'
import { istanbulDateKey } from '@/lib/schedule'
import { createClient } from '@/lib/supabase/server'
import { cn } from '@/lib/utils'
import { HakDuzeltDialog, HareketlerDialog, PaketIptal, SablonDurum } from './paket-aksiyonlar'
import { PaketSatDialog } from './paket-sat-dialog'
import { SablonDialog, type PaketSablonu } from './sablon-dialog'

type Bakiye = {
  id: string
  student_id: string
  student_name: string
  class_group_id: string | null
  group_name: string | null
  name: string
  lesson_count: number
  used: number
  remaining: number
  price: number
  starts_on: string
  expires_on: string | null
  days_left: number | null
  status: string
  effective_status: string
  contract_id: string | null
}

const DURUM: Record<string, { label: string; className: string }> = {
  active: { label: 'Aktif', className: 'text-emerald-600 dark:text-emerald-400 border-emerald-500/20 bg-emerald-500/10' },
  completed: { label: 'Bitti', className: 'text-muted-foreground' },
  expired: { label: 'Süresi doldu', className: 'text-rose-600 dark:text-rose-400 border-rose-500/20 bg-rose-500/10' },
  cancelled: { label: 'İptal', className: 'text-muted-foreground' },
}

const ORANGE = 'text-orange-600 dark:text-orange-400 border-orange-500/20 bg-orange-500/10'

export default async function PaketlerPage({ params, searchParams }: PageProps<'/[tenant]/paketler'>) {
  const { tenant: slug } = await params
  const sp = await searchParams
  const context = await requireTenantContext(slug)
  if (!hasPermission(context, 'lesson_packages.package.read')) notFound()

  const canManage = hasPermission(context, 'lesson_packages.package.manage')
  const canBill = hasPermission(context, 'lesson_packages.billing.manage')
  const showExpiry = hasFeature(context, 'lesson_packages.expiry')
  const canAdjust = canManage && hasFeature(context, 'lesson_packages.manual_adjustment')
  const payPerLesson = canBill && hasFeature(context, 'lesson_packages.pay_per_lesson')
  const canContract = isModuleEnabled(context, 'finance') && hasPermission(context, 'finance.contract.manage')
  const canViewContract = isModuleEnabled(context, 'finance') && hasPermission(context, 'finance.contract.read')
  const threshold = moduleSetting<number>(context, 'lesson_packages', 'low_balance_threshold')
  const validityDays = showExpiry ? moduleSetting<number>(context, 'lesson_packages', 'default_validity_days') : 0
  const subjectLabel = term(context, 'subject', 'Branş')
  const currency = context.tenant.currency

  const durumParam = typeof sp.durum === 'string' ? sp.durum : 'aktif'
  const durum = durumParam === 'tum' ? 'tum' : 'aktif'
  const q = (typeof sp.q === 'string' ? sp.q : '').trim()

  const supabase = await createClient()
  const [balRes, tplRes, subjRes, studRes] = await Promise.all([
    supabase.rpc('package_balances', { p_tenant_id: context.tenant.id }),
    supabase.from('package_templates')
      .select('id, name, subject_id, lesson_count, session_minutes, price, validity_days, is_active')
      .eq('tenant_id', context.tenant.id).order('is_active', { ascending: false }).order('name'),
    supabase.from('subjects').select('id, name').eq('tenant_id', context.tenant.id).eq('is_active', true).order('name'),
    canManage
      ? supabase.from('students').select('id, full_name').eq('tenant_id', context.tenant.id).is('deleted_at', null).order('full_name')
      : Promise.resolve({ data: [] as { id: string; full_name: string | null }[] }),
  ])

  const tumu = (balRes.data ?? []) as Bakiye[]
  const templates = (tplRes.data ?? []) as PaketSablonu[]
  const subjects = subjRes.data ?? []
  const subjectName = new Map(subjects.map((s) => [s.id, s.name]))
  const students = (studRes.data ?? []).map((s) => ({ id: s.id, full_name: s.full_name ?? '—' }))

  // Özet kartları
  const aktifler = tumu.filter((b) => b.effective_status === 'active')
  const azKalan = aktifler.filter((b) => b.remaining <= threshold).length
  const sureDolan = showExpiry
    ? tumu.filter((b) => b.effective_status === 'expired' && b.days_left !== null && b.days_left >= -30).length
    : 0
  const toplamKalan = aktifler.reduce((t, b) => t + Math.max(0, b.remaining), 0)

  const qLower = q.toLocaleLowerCase('tr-TR')
  const satirlar = tumu.filter((b) =>
    (durum === 'tum' || b.effective_status === 'active')
    && (!qLower || b.student_name.toLocaleLowerCase('tr-TR').includes(qLower)))

  const sekmeHref = (d: string) => `/${slug}/paketler${d === 'tum' ? '?durum=tum' : ''}${q ? `${d === 'tum' ? '&' : '?'}q=${encodeURIComponent(q)}` : ''}`
  const today = istanbulDateKey(new Date())

  const ozet = [
    { label: 'Aktif paket', value: aktifler.length },
    { label: 'Az kalan', value: azKalan },
    ...(showExpiry ? [{ label: 'Süresi dolan (30 gün)', value: sureDolan }] : []),
    { label: 'Toplam kalan ders', value: toplamKalan },
  ]

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Ders Paketleri</h1>
          <p className="text-sm text-muted-foreground">
            {tumu.length > 0 ? `${tumu.length} paket · ${aktifler.length} aktif` : 'Henüz paket satılmadı'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {payPerLesson && (
            <ButtonLink href={`/${slug}/paketler/ders-basi`} variant="outline">Ders başı ücretlendirme</ButtonLink>
          )}
          {canManage && (
            <PaketSatDialog
              tenantSlug={slug}
              students={students}
              templates={templates.filter((t) => t.is_active)}
              today={today}
              defaultValidityDays={validityDays}
              showExpiry={showExpiry}
              canContract={canContract}
              discounts={hasFeature(context, 'finance.discounts')}
              installments={hasFeature(context, 'finance.installments')}
              currency={currency}
            />
          )}
        </div>
      </div>

      <div className={cn('grid grid-cols-2 gap-3', showExpiry ? 'lg:grid-cols-4' : 'lg:grid-cols-3')}>
        {ozet.map((o) => (
          <Card key={o.label}>
            <CardContent className="flex flex-col gap-1 py-4">
              <span className="text-xs text-muted-foreground">{o.label}</span>
              <span className="text-2xl font-semibold tabular-nums">{o.value}</span>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Paket şablonları */}
      <Card>
        <CardHeader className="flex-row items-center justify-between gap-3">
          <CardTitle className="text-base">Paket şablonları</CardTitle>
          {canManage && <SablonDialog tenantSlug={slug} subjects={subjects} subjectLabel={subjectLabel} showExpiry={showExpiry} />}
        </CardHeader>
        <CardContent>
          {templates.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">
              Henüz şablon yok. Sık sattığınız paketleri şablon olarak tanımlayın.
            </p>
          ) : (
            <div className="overflow-hidden rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead>Paket</TableHead>
                    <TableHead className="hidden sm:table-cell">{subjectLabel}</TableHead>
                    <TableHead className="text-center">Ders</TableHead>
                    <TableHead className="hidden md:table-cell text-center">Süre</TableHead>
                    <TableHead className="text-right">Fiyat</TableHead>
                    {showExpiry && <TableHead className="hidden md:table-cell text-center">Geçerlilik</TableHead>}
                    {canManage && <TableHead className="text-right">İşlem</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {templates.map((t) => (
                    <TableRow key={t.id} className={cn(!t.is_active && 'opacity-60')}>
                      <TableCell>
                        <div className="flex items-center gap-2 font-medium">
                          {t.name}
                          {!t.is_active && <Badge variant="outline" className="text-[0.6rem] text-muted-foreground">Pasif</Badge>}
                        </div>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell text-sm text-muted-foreground">
                        {(t.subject_id && subjectName.get(t.subject_id)) || '—'}
                      </TableCell>
                      <TableCell className="text-center tabular-nums">{t.lesson_count}</TableCell>
                      <TableCell className="hidden md:table-cell text-center text-sm tabular-nums">
                        {t.session_minutes ? `${t.session_minutes} dk` : '—'}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{formatCurrency(t.price, currency)}</TableCell>
                      {showExpiry && (
                        <TableCell className="hidden md:table-cell text-center text-sm tabular-nums">
                          {t.validity_days ? `${t.validity_days} gün` : 'Süresiz'}
                        </TableCell>
                      )}
                      {canManage && (
                        <TableCell>
                          <div className="flex items-center justify-end gap-1">
                            <SablonDialog tenantSlug={slug} sablon={t} subjects={subjects} subjectLabel={subjectLabel} showExpiry={showExpiry} trigger="icon" />
                            <SablonDurum tenantSlug={slug} sablonId={t.id} aktif={t.is_active} />
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Satılan paketler */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold">Satılan paketler</h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg bg-muted p-[3px] text-sm">
              {(['aktif', 'tum'] as const).map((d) => (
                <Link
                  key={d}
                  href={sekmeHref(d)}
                  className={cn('rounded-md px-3 py-1 text-muted-foreground', durum === d && 'bg-background font-medium text-foreground shadow-sm')}
                >
                  {d === 'aktif' ? 'Aktif' : 'Tümü'}
                </Link>
              ))}
            </div>
            <form method="get" className="flex items-center gap-2">
              {durum === 'tum' && <input type="hidden" name="durum" value="tum" />}
              <Input name="q" defaultValue={q} placeholder="Öğrenci ara…" className="h-8 w-44" />
              <Button type="submit" variant="outline" size="sm">Ara</Button>
            </form>
          </div>
        </div>

        {satirlar.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-muted/20 py-16 text-center">
            <span className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground ring-1 ring-border shadow-sm">
              <Package className="size-6" />
            </span>
            <p className="font-medium">{tumu.length === 0 ? 'Henüz paket satılmadı' : 'Eşleşen paket yok'}</p>
            <p className="max-w-md text-sm text-muted-foreground">
              {tumu.length === 0
                ? 'Öğrencilere ders paketi satın; kalan hak, yoklamadan otomatik düşer.'
                : 'Filtreyi değiştirmeyi deneyin.'}
            </p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-lg border shadow-xs">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40">
                  <TableHead>Öğrenci</TableHead>
                  <TableHead>Paket</TableHead>
                  <TableHead className="hidden md:table-cell">Kullanım</TableHead>
                  <TableHead className="text-center">Kalan</TableHead>
                  {showExpiry && <TableHead className="hidden sm:table-cell">Son kullanma</TableHead>}
                  <TableHead>Durum</TableHead>
                  <TableHead className="text-right">İşlem</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {satirlar.map((b) => {
                  const durumBilgi = DURUM[b.effective_status] ?? DURUM.active!
                  const yuzde = b.lesson_count > 0 ? Math.min(100, Math.round((Math.max(0, b.used) / b.lesson_count) * 100)) : 0
                  const aktifPaket = b.effective_status === 'active'
                  const dolmus = b.effective_status === 'expired'
                  return (
                    <TableRow key={b.id} className={cn(b.effective_status === 'cancelled' && 'opacity-60')}>
                      <TableCell>
                        <Link href={`/${slug}/ogrenciler/${b.student_id}`} className="font-medium hover:underline">
                          {b.student_name}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <div className="font-medium">{b.name}</div>
                        <div className="text-xs text-muted-foreground">{b.group_name ?? 'Tüm dersler'}</div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-24 overflow-hidden rounded-full bg-muted">
                            <div className="h-full rounded-full bg-primary" style={{ width: `${yuzde}%` }} />
                          </div>
                          <span className="text-xs tabular-nums text-muted-foreground">{b.used}/{b.lesson_count}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge
                          variant="outline"
                          className={cn(
                            'tabular-nums',
                            b.remaining <= 0 ? 'text-muted-foreground' : aktifPaket && b.remaining <= threshold ? ORANGE : '',
                          )}
                        >
                          {b.remaining <= 0 ? 'Kalan 0' : aktifPaket && b.remaining <= threshold ? `Az kaldı · ${b.remaining}` : `Kalan ${b.remaining}`}
                        </Badge>
                      </TableCell>
                      {showExpiry && (
                        <TableCell className="hidden sm:table-cell text-sm">
                          {b.expires_on ? (
                            <div className={cn(dolmus && 'text-rose-600 dark:text-rose-400')}>
                              {formatDate(b.expires_on)}
                              {b.days_left !== null && b.effective_status !== 'cancelled' && b.effective_status !== 'completed' && (
                                <div className="text-xs">
                                  {b.days_left >= 0 ? `${b.days_left} gün kaldı` : `${-b.days_left} gün önce doldu`}
                                </div>
                              )}
                            </div>
                          ) : <span className="text-muted-foreground">Süresiz</span>}
                        </TableCell>
                      )}
                      <TableCell>
                        <Badge variant="outline" className={cn('text-[0.65rem]', durumBilgi.className)}>{durumBilgi.label}</Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-1">
                          {canViewContract && b.contract_id && (
                            <ButtonLink
                              href={`/${slug}/sozlesmeler/${b.contract_id}`}
                              variant="ghost"
                              size="icon-sm"
                              aria-label="Sözleşme"
                              title="Sözleşme"
                            >
                              <FileText className="size-4" />
                            </ButtonLink>
                          )}
                          <HareketlerDialog tenantSlug={slug} packageId={b.id} packageName={b.name} />
                          {canAdjust && b.effective_status !== 'cancelled' && (
                            <HakDuzeltDialog tenantSlug={slug} packageId={b.id} packageName={b.name} />
                          )}
                          {canManage && b.effective_status !== 'cancelled' && (
                            <PaketIptal tenantSlug={slug} packageId={b.id} />
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </div>
  )
}
