import Link from 'next/link'
import { ChevronRight } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { createClient } from '@/lib/supabase/server'
import { formatCurrency } from '@/lib/format'
import { cn } from '@/lib/utils'
import { KATEGORI_SIRASI, kategoriEtiketi } from '../katalog'

export const metadata = { title: 'Modüller' }

export default async function ModullerPage() {
  const supabase = await createClient()
  const [modulesRes, featuresRes, plansRes, planModulesRes, tenantModulesRes, typesRes] = await Promise.all([
    supabase
      .from('modules')
      .select('code, name, description, category, is_core, is_addon, is_active, monthly_price, depends_on, sort_order')
      .order('sort_order'),
    supabase.from('module_features').select('module_code, is_active'),
    supabase.from('plans').select('code, name').order('sort_order'),
    supabase.from('plan_modules').select('plan_code, module_code'),
    supabase.from('tenant_modules').select('module_code').eq('is_enabled', true),
    supabase.from('tenant_types').select('code, default_modules').eq('is_active', true),
  ])

  const modules = modulesRes.data ?? []
  const planName = new Map((plansRes.data ?? []).map((p) => [p.code, p.name]))
  const planOrder = new Map((plansRes.data ?? []).map((p, i) => [p.code, i]))

  const plansOf = new Map<string, string[]>()
  for (const pm of planModulesRes.data ?? []) {
    plansOf.set(pm.module_code, [...(plansOf.get(pm.module_code) ?? []), pm.plan_code])
  }
  const featureCount = new Map<string, { active: number; total: number }>()
  for (const f of featuresRes.data ?? []) {
    const c = featureCount.get(f.module_code) ?? { active: 0, total: 0 }
    c.total++
    if (f.is_active) c.active++
    featureCount.set(f.module_code, c)
  }
  const tenantCount = new Map<string, number>()
  for (const tm of tenantModulesRes.data ?? []) {
    tenantCount.set(tm.module_code, (tenantCount.get(tm.module_code) ?? 0) + 1)
  }
  const sectorCount = new Map<string, number>()
  for (const t of typesRes.data ?? []) {
    for (const m of t.default_modules) sectorCount.set(m, (sectorCount.get(m) ?? 0) + 1)
  }

  const kategoriler = [...new Set(modules.map((m) => m.category))].sort(
    (a, b) => (KATEGORI_SIRASI.indexOf(a) + 1 || 99) - (KATEGORI_SIRASI.indexOf(b) + 1 || 99),
  )

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Modüller</h1>
        <p className="text-sm text-muted-foreground">
          {modules.length} modül · {modules.filter((m) => !m.is_active).length} kapalı. Bir modülü açıp adını,
          açıklamasını, fiyatını, planlarını ve alt özelliklerini düzenleyin. Platformda kapatılan modül tüm
          kurumlarda gizlenir; kurumların seçimleri silinmez, yeniden açınca geri gelir.
        </p>
      </div>

      {kategoriler.map((kat) => (
        <section key={kat} className="flex flex-col gap-2">
          <h2 className="text-sm font-medium text-muted-foreground">{kategoriEtiketi(kat)}</h2>
          <div className="overflow-hidden rounded-lg bg-background shadow-xs">
            {modules
              .filter((m) => m.category === kat)
              .map((m) => {
                const fc = featureCount.get(m.code)
                const planlar = (plansOf.get(m.code) ?? []).sort(
                  (a, b) => (planOrder.get(a) ?? 0) - (planOrder.get(b) ?? 0),
                )
                return (
                  <Link
                    key={m.code}
                    href={`/yonetim/moduller/${m.code}`}
                    className={cn(
                      'flex items-center gap-4 border-b p-3 text-sm transition-colors last:border-0 hover:bg-muted/40',
                      !m.is_active && 'opacity-60',
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-medium">{m.name}</span>
                        <code className="text-[0.7rem] text-muted-foreground">{m.code}</code>
                        {m.is_core && <Badge variant="outline" className="text-[0.65rem]">Çekirdek</Badge>}
                        {m.is_addon && (
                          <Badge variant="outline" className="border-primary/20 bg-primary/10 text-[0.65rem] text-primary-accent">
                            Eklenti · {formatCurrency(Number(m.monthly_price), 'TRY')}
                          </Badge>
                        )}
                        {!m.is_active && (
                          <Badge variant="outline" className="border-rose-500/20 bg-rose-500/10 text-[0.65rem] text-rose-600 dark:text-rose-400">
                            Platformda kapalı
                          </Badge>
                        )}
                      </div>
                      {m.description && (
                        <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{m.description}</p>
                      )}
                    </div>
                    <div className="hidden w-40 text-xs text-muted-foreground md:block">
                      {m.is_core ? 'Her planda' : planlar.length ? planlar.map((p) => planName.get(p) ?? p).join(', ') : 'Plana dahil değil'}
                    </div>
                    <div className="hidden w-24 text-xs text-muted-foreground tabular-nums sm:block">
                      {fc ? `${fc.active}/${fc.total} özellik` : 'Özellik yok'}
                    </div>
                    <div className="hidden w-28 text-xs text-muted-foreground tabular-nums lg:block">
                      {tenantCount.get(m.code) ?? 0} kurumda açık
                      <br />
                      {sectorCount.get(m.code) ?? 0} sektör şablonunda
                    </div>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                  </Link>
                )
              })}
          </div>
        </section>
      ))}
    </div>
  )
}
