import { notFound } from 'next/navigation'
import * as Icons from 'lucide-react'

import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ButtonLink } from '@/components/ui/button-link'
import { hasPermission, requireTenantContext } from '@/lib/auth/tenant-context'
import { createClient } from '@/lib/supabase/server'
import { formatCurrency } from '@/lib/format'
import { cn } from '@/lib/utils'
import { AyarlarNav } from '../ayarlar-nav'
import { ModulKontrol, type ModulDurum } from './modul-kontrol'
import { ModulAyarDialog, type OzellikSecimi } from './modul-ayar-dialog'
import { hasModuleSettings } from '@/lib/modules/settings'
import { PlanSecici, type PlanKarti } from './plan-secici'

// Lucide ikon adını bileşene çevir (registry'deki icon alanları kebab-case).
function iconFor(name: string | null): Icons.LucideIcon {
  if (!name) return Icons.Package
  const pascal = name.split('-').map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join('')
  return (Icons as unknown as Record<string, Icons.LucideIcon>)[pascal] ?? Icons.Package
}

/** Kullanım / limit sayacı satırı. */
function Sayac({ label, used, limit }: { label: string; used: number; limit: number | null }) {
  const oran = limit ? Math.min(100, Math.round((used / limit) * 100)) : 0
  const dolu = limit != null && used >= limit
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span className={cn('tabular-nums font-medium', dolu && 'text-amber-600 dark:text-amber-400')}>
          {used}
          <span className="text-muted-foreground font-normal">
            {limit ? ` / ${limit}` : ' / ∞'}
          </span>
        </span>
      </div>
      {limit != null && (
        <div className="h-1.5 overflow-hidden rounded-full bg-muted">
          <div
            className={cn('h-full rounded-full', dolu ? 'bg-amber-500' : 'bg-primary/60')}
            style={{ width: `${Math.max(oran, 2)}%` }}
          />
        </div>
      )}
    </div>
  )
}

export default async function ModullerPage({ params }: PageProps<'/[tenant]/ayarlar/moduller'>) {
  const { tenant: slug } = await params
  const context = await requireTenantContext(slug)

  if (!hasPermission(context, 'core.module.manage')) {
    notFound()
  }

  const tenantId = context.tenant.id
  const supabase = await createClient()

  const [
    modulesRes,
    tenantModulesRes,
    featuresRes,
    plansRes,
    planModulesRes,
    addonsRes,
    tenantRes,
    studentsCount,
    staffCount,
    branchesCount,
  ] = await Promise.all([
    supabase.from('modules').select('code, name, description, icon, is_core, is_addon, monthly_price, depends_on, sort_order').eq('is_active', true).order('sort_order'),
    supabase.from('tenant_modules').select('module_code, is_enabled, settings, features').eq('tenant_id', tenantId),
    supabase.from('module_features').select('module_code, key, name, description, default_enabled, depends_on, requires_modules').eq('is_active', true).order('sort_order'),
    supabase.from('plans').select('code, name, description, monthly_price, yearly_price, max_students, max_branches, max_staff, sort_order').eq('is_active', true).eq('is_public', true).order('sort_order'),
    supabase.from('plan_modules').select('plan_code, module_code'),
    supabase.from('tenant_addons').select('module_code').eq('tenant_id', tenantId),
    supabase.from('tenants').select('status, plan_code').eq('id', tenantId).single(),
    supabase.from('students').select('*', { count: 'exact', head: true }).eq('tenant_id', tenantId).is('deleted_at', null),
    supabase.from('staff').select('*', { count: 'exact', head: true }).eq('tenant_id', tenantId).is('deleted_at', null),
    supabase.from('branches').select('*', { count: 'exact', head: true }).eq('tenant_id', tenantId).is('deleted_at', null),
  ])

  const modules = modulesRes.data ?? []
  const settingsByCode = new Map(
    (tenantModulesRes.data ?? []).map((t) => [t.module_code, (t.settings ?? {}) as Record<string, unknown>]),
  )
  const storedFeaturesByCode = new Map(
    (tenantModulesRes.data ?? []).map((t) => [t.module_code, (t.features ?? {}) as Record<string, unknown>]),
  )
  // Etkin = açık ve hak edilmiş; bağlam bunu veritabanında çözülmüş getiriyor.
  const enabledSet = new Set(context.modules.map((m) => m.code))
  const addedSet = new Set((addonsRes.data ?? []).map((a) => a.module_code))
  const status = tenantRes.data?.status ?? 'active'
  // Süresi dolmuş deneme "deneme" sayılmaz: hak çözümü de böyle davranıyor.
  const isTrial = status === 'trial' && (context.tenant.trial_days_left ?? 0) > 0
  const currentPlanCode = tenantRes.data?.plan_code ?? 'baslangic'

  // Plan -> modül kodları eşlemesi
  const planModulesByPlan = new Map<string, Set<string>>()
  for (const pm of planModulesRes.data ?? []) {
    if (!planModulesByPlan.has(pm.plan_code)) planModulesByPlan.set(pm.plan_code, new Set())
    planModulesByPlan.get(pm.plan_code)!.add(pm.module_code)
  }
  const currentPlanModules = planModulesByPlan.get(currentPlanCode) ?? new Set<string>()
  const moduleNameByCode = new Map(modules.map((m) => [m.code, m.name]))

  // Modül → özellik seçimleri (kayıtlı değer, yoksa katalog varsayılanı).
  function ozelliklerFor(code: string): OzellikSecimi[] {
    const stored = storedFeaturesByCode.get(code) ?? {}
    return (featuresRes.data ?? [])
      .filter((f) => f.module_code === code)
      .map((f) => ({
        key: f.key,
        name: f.name,
        description: f.description,
        enabled: typeof stored[f.key] === 'boolean' ? (stored[f.key] as boolean) : f.default_enabled,
        dependsOn: f.depends_on,
        missingModules: f.requires_modules
          .filter((r) => !enabledSet.has(r))
          .map((r) => moduleNameByCode.get(r) ?? r),
      }))
  }

  // Plan kartları için modül adları
  const planCards: PlanKarti[] = (plansRes.data ?? []).map((p) => ({
    code: p.code,
    name: p.name,
    description: p.description,
    monthly_price: Number(p.monthly_price),
    yearly_price: p.yearly_price != null ? Number(p.yearly_price) : null,
    max_students: p.max_students,
    max_branches: p.max_branches,
    max_staff: p.max_staff,
    moduleNames: [...(planModulesByPlan.get(p.code) ?? [])]
      .map((c) => moduleNameByCode.get(c) ?? c),
  }))

  // Her modülün hak/rozet durumu
  function durumFor(m: (typeof modules)[number]): ModulDurum {
    const inPlan = currentPlanModules.has(m.code)
    const added = addedSet.has(m.code)
    const entitled = m.is_core || isTrial || inPlan || added
    return {
      code: m.code,
      isCore: m.is_core,
      isAddon: m.is_addon,
      monthlyPrice: Number(m.monthly_price),
      enabled: enabledSet.has(m.code),
      entitled,
      added,
    }
  }

  // İki bölüm: plana dahil olanlar ve eklentiler
  const dahilModules = modules.filter((m) => m.is_core || currentPlanModules.has(m.code))
  const eklentiModules = modules.filter((m) => m.is_addon && !currentPlanModules.has(m.code))

  const navItems = [
    { href: `/${slug}/ayarlar`, label: 'Kurum bilgileri' },
    { href: `/${slug}/ayarlar/moduller`, label: 'Plan ve Modüller' },
  ]

  const aktifPlan = planCards.find((p) => p.code === currentPlanCode)

  function ModulSatiri({ m }: { m: (typeof modules)[number] }) {
    const Icon = iconFor(m.icon)
    const durum = durumFor(m)
    const inPlan = currentPlanModules.has(m.code)
    const ozellikler = ozelliklerFor(m.code)
    return (
      <Card>
        <CardContent className="flex items-center gap-4 p-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted">
            <Icon className="size-5 text-muted-foreground" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium">{m.name}</span>
              {m.is_core ? (
                <Badge variant="outline" className="text-[0.65rem] text-muted-foreground">Çekirdek</Badge>
              ) : inPlan ? (
                <Badge variant="outline" className="border-primary/20 bg-primary/10 text-primary-accent text-[0.65rem]">Dahil</Badge>
              ) : durum.added ? (
                <Badge variant="outline" className="border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[0.65rem]">Eklenti • Ekli</Badge>
              ) : m.is_addon ? (
                <Badge variant="outline" className="text-[0.65rem] text-muted-foreground">
                  Eklenti · {formatCurrency(Number(m.monthly_price), 'TRY')}/ay
                </Badge>
              ) : null}
              {isTrial && !m.is_core && (
                <Badge variant="outline" className="text-[0.65rem] text-muted-foreground">Denemede açık</Badge>
              )}
            </div>
            {m.description && (
              <p className="mt-0.5 text-xs text-muted-foreground">{m.description}</p>
            )}
          </div>
          {durum.enabled && (hasModuleSettings(m.code) || ozellikler.length > 0) && (
            <ModulAyarDialog
              tenantSlug={slug}
              moduleCode={m.code}
              moduleName={m.name}
              current={settingsByCode.get(m.code) ?? {}}
              features={ozellikler}
            />
          )}
          <ModulKontrol tenantSlug={slug} durum={durum} />
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Plan ve Modüller</h1>
        <p className="text-sm text-muted-foreground">
          Planınızı seçin, modülleri açıp kapatın veya eklenti ekleyin.
        </p>
      </div>

      <AyarlarNav items={navItems} />

      {isTrial && (
        <div className="rounded-lg border border-primary/20 bg-primary/5 px-4 py-3 text-sm">
          <span className="font-medium text-primary-accent">Deneme sürümü</span>
          <span className="text-muted-foreground">
            {' '}— Tüm modüller şu an açık. Deneme bitince seçtiğiniz plan ve eklentiler geçerli olur.
          </span>
        </div>
      )}

      {/* Plan seçimi */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium text-muted-foreground">Plan</h2>
          <ButtonLink href={`/${slug}/satin-al`} size="sm">Satın Al / Aboneliği Başlat</ButtonLink>
        </div>
        <PlanSecici
          plans={planCards}
          currentPlanCode={currentPlanCode}
          tenantSlug={slug}
        />
      </section>

      {/* Kullanım / limitler */}
      {aktifPlan && (
        <Card>
          <CardContent className="grid gap-4 p-4 sm:grid-cols-3">
            <Sayac label="Öğrenci" used={studentsCount.count ?? 0} limit={aktifPlan.max_students} />
            <Sayac label="Personel" used={staffCount.count ?? 0} limit={aktifPlan.max_staff} />
            <Sayac label="Şube" used={branchesCount.count ?? 0} limit={aktifPlan.max_branches} />
          </CardContent>
        </Card>
      )}

      {/* Plana dahil modüller */}
      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-medium text-muted-foreground">Planınıza dahil</h2>
        {dahilModules.map((m) => (
          <ModulSatiri key={m.code} m={m} />
        ))}
      </section>

      {/* Eklentiler */}
      {eklentiModules.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-medium text-muted-foreground">Eklentiler</h2>
          {eklentiModules.map((m) => (
            <ModulSatiri key={m.code} m={m} />
          ))}
        </section>
      )}
    </div>
  )
}
