import Link from 'next/link'
import {
  CalendarDays,
  ClipboardList,
  Clock,
  Layers,
  MapPin,
  TrendingUp,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react'

import { ButtonLink } from '@/components/ui/button-link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { hasPermission, isModuleEnabled, requireTenantContext, term } from '@/lib/auth/tenant-context'
import { hasFeature } from '@/lib/modules/features'
import { createClient } from '@/lib/supabase/server'
import { formatCurrency, formatLongDate } from '@/lib/format'
import { formatSessionTime, istanbulDateKey } from '@/lib/schedule'
import { cn } from '@/lib/utils'

type OzetKart = {
  label: string
  value: number | string
  hint: string
  icon: LucideIcon
  href?: string
  tone?: string
}

export default async function TenantAnaSayfa({ params }: PageProps<'/[tenant]'>) {
  const { tenant: slug } = await params
  const context = await requireTenantContext(slug)
  const supabase = await createClient()

  const tenantId = context.tenant.id
  const now = new Date()
  const todayKey = istanbulDateKey(now)
  // Bugün civarı geniş UTC aralığı (İstanbul gününe göre filtrelenecek)
  const dayStart = new Date(now.getTime() - 27 * 60 * 60 * 1000).toISOString()
  const dayEnd = new Date(now.getTime() + 27 * 60 * 60 * 1000).toISOString()

  // Kart ve kısayollar hem izne hem kurumun açık modül/özelliğine bağlı:
  // kapalı modülün özeti, bağlantısı, sorgusu hiç yok.
  const egitim = isModuleEnabled(context, 'academics')
  const takvim = isModuleEnabled(context, 'scheduling')
  const canFinance = isModuleEnabled(context, 'finance') && hasPermission(context, 'finance.payment.read')
  const gecikme = canFinance && hasFeature(context, 'finance.overdue_tracking')
  const canAttendance =
    hasFeature(context, 'scheduling.attendance') && hasPermission(context, 'scheduling.attendance.read')

  // Kurulumu bitmemiş kurumda yöneticiye sihirbaza dönüş kartı.
  const kurulumYetkisi = hasPermission(context, 'core.module.manage')
  // Resmî tatilden 2 gün önce yöneticiye "kurs açık mı?" sorusu.
  const tatilYetkisi = takvim && hasPermission(context, 'scheduling.session.manage')
  const [ogrenciler, gruplar, bugunRes, bekleyenYoklama, finance, kurulumRes, tatilRes] = await Promise.all([
    supabase.from('students').select('id', { count: 'exact', head: true }).eq('tenant_id', tenantId).eq('status', 'active').is('deleted_at', null),
    egitim
      ? supabase.from('class_groups').select('id', { count: 'exact', head: true }).eq('tenant_id', tenantId).eq('status', 'active').is('deleted_at', null)
      : Promise.resolve({ count: 0 }),
    takvim
      ? supabase
          .from('sessions')
          .select('id, starts_at, ends_at, status, attendance_taken_at, class_groups(name), classrooms(name)')
          .eq('tenant_id', tenantId)
          .neq('status', 'cancelled')
          .gte('starts_at', dayStart)
          .lte('starts_at', dayEnd)
          .order('starts_at')
      : Promise.resolve({ data: [] }),
    canAttendance
      ? supabase.from('sessions').select('id', { count: 'exact', head: true }).eq('tenant_id', tenantId).eq('status', 'scheduled').is('attendance_taken_at', null).lt('ends_at', now.toISOString())
      : Promise.resolve({ count: 0 }),
    canFinance
      ? supabase.rpc('get_finance_summary', { p_tenant_id: tenantId })
      : Promise.resolve({ data: null }),
    kurulumYetkisi
      ? supabase.from('tenants').select('onboarding').eq('id', tenantId).single()
      : Promise.resolve({ data: null }),
    tatilYetkisi
      ? supabase.rpc('upcoming_official_holiday', { p_tenant_id: tenantId, p_days: 2 })
      : Promise.resolve({ data: null }),
  ])
  const yaklasanTatil = tatilRes.data?.[0] ?? null

  type SessionRow = {
    id: string
    starts_at: string
    ends_at: string
    status: string
    attendance_taken_at: string | null
    class_groups: { name: string } | null
    classrooms: { name: string } | null
  }
  const todaySessions = ((bugunRes.data ?? []) as unknown as SessionRow[])
    .filter((s) => istanbulDateKey(s.starts_at) === todayKey)

  const summary = (finance as { data: { month_collected: number; overdue_amount: number; overdue_count: number } | null }).data

  const groupTerm = term(context, 'class_group', 'Sınıf/Grup')
  const sessionTerm = term(context, 'session', 'Ders')
  const studentTerm = term(context, 'student', 'Öğrenci')
  const currency = context.tenant.currency

  const kartlar: OzetKart[] = [
    { label: `Aktif ${studentTerm}`, value: ogrenciler.count ?? 0, hint: 'Kayıtlı ve devam eden', icon: Users, href: `/${slug}/ogrenciler` },
  ]
  if (egitim) {
    kartlar.push({ label: `Aktif ${groupTerm}`, value: gruplar.count ?? 0, hint: 'Devam eden', icon: Layers, href: `/${slug}/gruplar` })
  }
  if (canFinance && summary) {
    kartlar.push({ label: 'Bu ay tahsilat', value: formatCurrency(summary.month_collected, currency), hint: 'Bu ay toplanan', icon: TrendingUp, href: `/${slug}/tahsilat`, tone: 'text-emerald-600 dark:text-emerald-400' })
    if (gecikme) {
      kartlar.push({ label: 'Gecikmiş alacak', value: formatCurrency(summary.overdue_amount, currency), hint: summary.overdue_count > 0 ? `${summary.overdue_count} taksit` : 'Yok', icon: Wallet, href: `/${slug}/tahsilat`, tone: summary.overdue_amount > 0 ? 'text-rose-600 dark:text-rose-400' : undefined })
    }
  }
  // Boş kalan yuvaları takvim kartları doldurur (en fazla dört kart).
  if (takvim && kartlar.length < 4) {
    kartlar.push({ label: `Bugünkü ${sessionTerm}`, value: todaySessions.length, hint: 'Bugün planlanan', icon: CalendarDays, href: `/${slug}/takvim` })
  }
  if (canAttendance && kartlar.length < 4) {
    kartlar.push({ label: 'Bekleyen yoklama', value: bekleyenYoklama.count ?? 0, hint: 'Ders bitti, girilmedi', icon: ClipboardList, href: `/${slug}/yoklama` })
  }

  const hasData = (ogrenciler.count ?? 0) > 0

  const kurulumBitmedi =
    kurulumYetkisi && !(kurulumRes.data?.onboarding as { completed_at?: string } | null)?.completed_at

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Genel Bakış</h1>
        <p className="text-sm text-muted-foreground">{context.tenant.name} — bugünün özeti</p>
      </div>

      {kurulumBitmedi && (
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="font-medium">Kurulumu tamamlayın</div>
              <p className="text-sm text-muted-foreground">
                Birkaç soruyla ekranları kurumunuza göre ayarlayın, öğretmen ve ücretlerinizi ekleyin.
              </p>
            </div>
            <ButtonLink href={`/kurulum/${slug}`} className="shrink-0">Kaldığım yerden devam et</ButtonLink>
          </CardContent>
        </Card>
      )}

      {yaklasanTatil && (
        <Card className="border-amber-500/40 bg-amber-500/[0.06]">
          <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <CalendarDays className="mt-0.5 size-5 shrink-0 text-amber-600 dark:text-amber-400" />
              <div>
                <div className="font-medium">Önümüzdeki resmî tatilde kurs açık mı?</div>
                <p className="text-sm text-muted-foreground">
                  {yaklasanTatil.name} · {formatLongDate(yaklasanTatil.holiday_date)}
                  {yaklasanTatil.days_left === 1 ? ' (yarın)' : ` (${yaklasanTatil.days_left} gün sonra)`}.{' '}
                  {yaklasanTatil.is_open
                    ? 'Şu an açık olarak işaretli: dersler normal yapılır.'
                    : 'Şu an kapalı olarak işaretli: o gün ders yapılmaz.'}
                </p>
              </div>
            </div>
            <ButtonLink href={`/${slug}/takvim/tatiller#resmi-tatiller`} variant="outline" className="shrink-0">
              Resmî tatil ayarları
            </ButtonLink>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kartlar.map((kart) => {
          const govde = (
            <Card
              className={cn(
                'h-full',
                kart.href &&
                  'transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md',
              )}
            >
              <CardContent className="flex items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary-accent ring-1 ring-primary/10">
                  <kart.icon className="size-5" />
                </span>
                <div className="min-w-0">
                  <div className="truncate text-xs font-medium text-muted-foreground">{kart.label}</div>
                  <div className={cn('mt-0.5 text-2xl font-semibold tabular-nums tracking-tight', kart.tone)}>
                    {kart.value}
                  </div>
                  <div className="truncate text-xs text-muted-foreground">{kart.hint}</div>
                </div>
              </CardContent>
            </Card>
          )
          return kart.href ? (
            <Link key={kart.label} href={kart.href} className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 rounded-xl">
              {govde}
            </Link>
          ) : (
            <div key={kart.label}>{govde}</div>
          )
        })}
      </div>

      {hasData ? (
        <div className="grid gap-5 lg:grid-cols-2">
          {/* Bugünkü program */}
          {takvim && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <CardTitle className="text-base">Bugünkü {sessionTerm.toLocaleLowerCase('tr-TR')} programı</CardTitle>
                <Link href={`/${slug}/takvim`} className="text-xs font-medium text-primary-accent hover:underline">Takvim</Link>
              </CardHeader>
              <CardContent>
                {todaySessions.length === 0 ? (
                  <p className="py-4 text-center text-sm text-muted-foreground">Bugün {sessionTerm.toLocaleLowerCase('tr-TR')} yok.</p>
                ) : (
                  <ul className="flex flex-col divide-y">
                    {todaySessions.map((s) => (
                      <li key={s.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                        <span className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-1 text-xs font-medium tabular-nums">
                          <Clock className="size-3 text-muted-foreground" />
                          {formatSessionTime(s.starts_at)}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-sm">{s.class_groups?.name ?? '—'}</span>
                        {hasFeature(context, 'academics.classrooms') && s.classrooms?.name && (
                          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                            <MapPin className="size-3" />{s.classrooms.name}
                          </span>
                        )}
                        {s.attendance_taken_at && (
                          <span className="text-xs text-emerald-600 dark:text-emerald-400">✓</span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          )}

          {/* Hızlı erişim / bekleyen işler */}
          <Card>
            <CardHeader><CardTitle className="text-base">Hızlı erişim</CardTitle></CardHeader>
            <CardContent className="flex flex-col gap-2">
              {canAttendance && (bekleyenYoklama.count ?? 0) > 0 && (
                <Link href={`/${slug}/yoklama`} className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm dark:border-amber-900 dark:bg-amber-950/30">
                  <span className="inline-flex items-center gap-2 font-medium text-amber-900 dark:text-amber-200">
                    <ClipboardList className="size-4" />
                    {bekleyenYoklama.count} bekleyen yoklama
                  </span>
                  <span className="text-amber-700 dark:text-amber-300">→</span>
                </Link>
              )}
              {gecikme && summary && summary.overdue_count > 0 && (
                <Link href={`/${slug}/tahsilat`} className="flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm dark:border-rose-900 dark:bg-rose-950/30">
                  <span className="inline-flex items-center gap-2 font-medium text-rose-900 dark:text-rose-200">
                    <Wallet className="size-4" />
                    {summary.overdue_count} gecikmiş taksit
                  </span>
                  <span className="text-rose-700 dark:text-rose-300">→</span>
                </Link>
              )}
              <div className="flex flex-wrap gap-2 pt-1">
                <ButtonLink href={`/${slug}/ogrenciler/yeni`} size="sm" variant="outline">Öğrenci ekle</ButtonLink>
                {egitim && <ButtonLink href={`/${slug}/gruplar`} size="sm" variant="outline">{groupTerm}</ButtonLink>}
                {canFinance && <ButtonLink href={`/${slug}/sozlesmeler`} size="sm" variant="outline">Sözleşmeler</ButtonLink>}
              </div>
            </CardContent>
          </Card>
        </div>
      ) : (
        <Card>
          <CardHeader><CardTitle className="text-base">Başlarken</CardTitle></CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm text-muted-foreground">
            <p>
              Kurumunuz kuruldu. Sıradaki adımlar: {term(context, 'subject', 'branşlarınızı')} tanımlayın,
              {' '}{term(context, 'course', 'programlarınızı')} oluşturun, ardından öğrenci kaydı almaya başlayın.
            </p>
            <div className="flex flex-wrap gap-2">
              {hasFeature(context, 'academics.subjects') && (
                <ButtonLink href={`/${slug}/branslar`} size="sm" variant="outline">Branş ekle</ButtonLink>
              )}
              <ButtonLink href={`/${slug}/ogrenciler`} size="sm" variant="outline">Öğrenci ekle</ButtonLink>
              <ButtonLink href={`/${slug}/ayarlar`} size="sm" variant="outline">Kurum ayarları</ButtonLink>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
