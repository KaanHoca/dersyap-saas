import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { createClient } from '@/lib/supabase/server'
import { getModuleSettingDefs } from '@/lib/modules/settings'
import { kategoriEtiketi } from '../../katalog'
import { ModulForm } from './modul-form'
import { OzellikSatiri } from './ozellik-satiri'

export const metadata = { title: 'Modül' }

export default async function ModulDetayPage({ params }: PageProps<'/yonetim/moduller/[kod]'>) {
  const { kod } = await params
  const supabase = await createClient()

  const [moduleRes, allModulesRes, featuresRes, plansRes, planModulesRes, typesRes, tenantModulesRes] =
    await Promise.all([
      supabase
        .from('modules')
        .select('code, name, description, category, is_core, is_addon, is_active, monthly_price, depends_on, sort_order, base_route')
        .eq('code', kod)
        .maybeSingle(),
      supabase.from('modules').select('code, name, depends_on'),
      supabase
        .from('module_features')
        .select('module_code, key, name, description, is_active, default_enabled, min_plan, depends_on, requires_modules, sort_order')
        .order('sort_order'),
      supabase.from('plans').select('code, name, is_active').order('sort_order'),
      supabase.from('plan_modules').select('plan_code').eq('module_code', kod),
      supabase.from('tenant_types').select('code, name, default_modules').order('sort_order'),
      supabase.from('tenant_modules').select('tenant_id').eq('module_code', kod).eq('is_enabled', true),
    ])

  const m = moduleRes.data
  if (!m) notFound()

  const moduleName = new Map((allModulesRes.data ?? []).map((x) => [x.code, x.name]))
  const allFeatures = featuresRes.data ?? []
  const featureName = new Map(allFeatures.map((f) => [`${f.module_code}.${f.key}`, f.name]))
  const features = allFeatures.filter((f) => f.module_code === kod)
  const gerektirdigi = m.depends_on.map((c) => moduleName.get(c) ?? c)
  const bagliOlanlar = (allModulesRes.data ?? []).filter((x) => x.depends_on.includes(kod)).map((x) => x.name)
  const sektorler = (typesRes.data ?? []).filter((t) => t.default_modules.includes(kod)).map((t) => t.name)
  const plans = (plansRes.data ?? []).map((p) => ({ code: p.code, name: p.name }))
  const ayarSayisi = getModuleSettingDefs(kod).length

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <Link href="/yonetim/moduller" className="flex w-fit items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-3.5" />Modüller
        </Link>
        <h1 className="text-2xl font-semibold">{m.name}</h1>
        <p className="text-sm text-muted-foreground">
          <code>{m.code}</code> · {kategoriEtiketi(m.category)}
          {m.base_route && <> · <code>/{m.base_route.replace(/^\//, '')}</code></>}
          {' · '}
          {tenantModulesRes.data?.length ?? 0} kurumda açık
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <ModulForm
          modul={{
            code: m.code,
            name: m.name,
            description: m.description ?? '',
            is_core: m.is_core,
            is_addon: m.is_addon,
            is_active: m.is_active,
            monthly_price: Number(m.monthly_price),
            sort_order: m.sort_order,
            plans: (planModulesRes.data ?? []).map((p) => p.plan_code),
          }}
          plans={plans}
        />

        <Card>
          <CardHeader><CardTitle className="text-sm">İlişkiler</CardTitle></CardHeader>
          <CardContent className="flex flex-col gap-3 text-xs">
            <Iliski baslik="Gerektirdiği modüller" degerler={gerektirdigi} bos="Yok" />
            <Iliski baslik="Buna bağlı modüller" degerler={bagliOlanlar} bos="Yok" />
            <Iliski baslik="Varsayılan olduğu sektörler" degerler={sektorler} bos="Hiçbiri" />
            <p className="text-muted-foreground">
              Kurumun değiştirebildiği ayar sayısı: {ayarSayisi}. Ayarların kendisi kodda tanımlıdır
              (<code>src/lib/modules/settings.ts</code>); sektör şablonundan varsayılan değerleri değiştirilebilir.
            </p>
          </CardContent>
        </Card>
      </div>

      <section className="flex flex-col gap-2">
        <div>
          <h2 className="text-base font-semibold">Alt özellikler</h2>
          <p className="text-xs text-muted-foreground">
            Platformda kapalı özellik hiçbir kurumda çalışmaz ve kurum ayarlarında görünmez. “Yeni kurumda açık”,
            kurumun kendisi seçim yapmadıysa geçerli olan değerdir (sektör şablonu bunu ezebilir). En düşük plan,
            özelliği yalnız o plan ve üstündeki kurumlara açar; deneme süresindekiler her şeyi kullanır.
          </p>
        </div>
        {features.length === 0 ? (
          <div className="rounded-lg bg-background p-6 text-center text-sm text-muted-foreground shadow-xs">
            Bu modülün alt özelliği yok.
          </div>
        ) : (
          <div className="overflow-hidden rounded-lg bg-background shadow-xs">
            {features.map((f) => (
              <OzellikSatiri
                key={f.key}
                ozellik={{
                  module: f.module_code,
                  key: f.key,
                  name: f.name,
                  description: f.description ?? '',
                  is_active: f.is_active,
                  default_enabled: f.default_enabled,
                  min_plan: f.min_plan,
                  sort_order: f.sort_order,
                  dependsOn: f.depends_on.map((d) => featureName.get(d) ?? d),
                  requiresModules: f.requires_modules.map((r) => moduleName.get(r) ?? r),
                }}
                plans={plans}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

function Iliski({ baslik, degerler, bos }: { baslik: string; degerler: string[]; bos: string }) {
  return (
    <div>
      <div className="font-medium">{baslik}</div>
      <div className="text-muted-foreground">{degerler.length ? degerler.join(', ') : bos}</div>
    </div>
  )
}
