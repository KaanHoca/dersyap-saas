import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { createClient } from '@/lib/supabase/server'
import { fetchAdminTenants, fetchTenantEntitlements } from '@/lib/platform'
import { cn } from '@/lib/utils'
import { ModulAyarDialog, type OzellikSecimi } from '@/app/[tenant]/ayarlar/moduller/modul-ayar-dialog'
import { kurumModulYapilandir } from '../../actions'
import { statusMeta } from '../../durum'
import { KATEGORI_SIRASI, kategoriEtiketi } from '../../katalog'
import { KurumModulKontrol } from './kurum-modul-kontrol'

export const metadata = { title: 'Kurum modülleri' }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default async function KurumDetayPage({ params }: PageProps<'/yonetim/kurumlar/[id]'>) {
  const { id } = await params
  if (!UUID.test(id)) notFound()

  const tenant = (await fetchAdminTenants()).find((t) => t.id === id)
  if (!tenant) notFound()

  const supabase = await createClient()
  const [hak, modulesRes, tenantModulesRes, addonsRes, planModulesRes, featuresRes] = await Promise.all([
    fetchTenantEntitlements(id),
    supabase
      .from('modules')
      .select('code, name, category, is_core, is_addon, depends_on, sort_order')
      .eq('is_active', true)
      .order('sort_order'),
    supabase.from('tenant_modules').select('module_code, is_enabled, features, settings').eq('tenant_id', id),
    supabase.from('tenant_addons').select('module_code, is_gift').eq('tenant_id', id),
    supabase.from('plan_modules').select('module_code').eq('plan_code', tenant.plan_code ?? ''),
    supabase
      .from('module_features')
      .select('module_code, key, name, description, default_enabled, depends_on, requires_modules')
      .eq('is_active', true)
      .order('sort_order'),
  ])

  const entitled = new Set(hak?.entitled ?? [])
  const active = new Set(hak?.active ?? [])
  const tm = new Map((tenantModulesRes.data ?? []).map((t) => [t.module_code, t]))
  const addons = new Map((addonsRes.data ?? []).map((a) => [a.module_code, a.is_gift]))
  const inPlan = new Set((planModulesRes.data ?? []).map((p) => p.module_code))
  const modules = [...(modulesRes.data ?? [])].sort(
    (a, b) =>
      (KATEGORI_SIRASI.indexOf(a.category) + 1 || 99) - (KATEGORI_SIRASI.indexOf(b.category) + 1 || 99) ||
      a.sort_order - b.sort_order,
  )
  const moduleName = new Map(modules.map((m) => [m.code, m.name]))
  const durum = statusMeta(tenant.status)
  const denemede = tenant.status === 'trial'
  const hakliCalisir = tenant.status === 'active' || tenant.status === 'past_due'

  function kaynak(code: string, isCore: boolean): string {
    if (isCore) return 'Çekirdek'
    if (addons.get(code) === true) return 'Hediye'
    if (addons.get(code) === false) return 'Ücretli eklenti'
    if (inPlan.has(code)) return 'Plana dahil'
    if (entitled.has(code)) return denemede ? 'Deneme süresi' : 'Bağımlılık'
    return 'Hakkı yok'
  }

  function ozelliklerFor(code: string): OzellikSecimi[] {
    const stored = (tm.get(code)?.features ?? {}) as Record<string, unknown>
    return (featuresRes.data ?? [])
      .filter((f) => f.module_code === code)
      .map((f) => ({
        key: f.key,
        name: f.name,
        description: f.description,
        enabled: typeof stored[f.key] === 'boolean' ? (stored[f.key] as boolean) : f.default_enabled,
        dependsOn: f.depends_on,
        missingModules: f.requires_modules.filter((r) => !active.has(r)).map((r) => moduleName.get(r) ?? r),
      }))
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <Link href="/yonetim" className="flex w-fit items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-3.5" />Kiracılar
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold">{tenant.name}</h1>
          <Badge variant="outline" className={durum.className}>{durum.label}</Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          /{tenant.slug} · Plan: {tenant.plan_name ?? '—'} · {tenant.student_count} öğrenci · {tenant.staff_count} personel
        </p>
      </div>

      <div className="rounded-lg bg-background p-3 text-xs text-muted-foreground shadow-xs">
        Buradaki değişiklikler kurum yöneticisinin kendi “Plan ve Modüller” ekranından yapabildikleriyle aynıdır;
        ek olarak, planında olmayan bir modülü <strong>hediye</strong> edebilirsiniz (ücretsiz eklenti, gelire
        sayılmaz).
        {denemede && ' Kurum deneme süresinde: süre bitene kadar tüm modülleri kullanabilir; hediyeler süre bitince de geçerli kalır.'}
        {!denemede && !hakliCalisir && ' Kurum askıda/iptal: yalnız çekirdek modüller çalışır.'}
      </div>

      <div className="overflow-hidden rounded-lg bg-background shadow-xs">
        {modules.map((m, i) => {
          const acik = active.has(m.code)
          const hakVar = entitled.has(m.code)
          const yeniKategori = i === 0 || modules[i - 1].category !== m.category
          const ozellikler = ozelliklerFor(m.code)
          const kayitliAcik = tm.get(m.code)?.is_enabled === true
          return (
            <div key={m.code}>
              {yeniKategori && (
                <div className="border-b bg-muted/40 px-3 py-1.5 text-[0.7rem] font-medium tracking-wide text-muted-foreground">
                  {kategoriEtiketi(m.category).toLocaleUpperCase('tr-TR')}
                </div>
              )}
              <div className={cn('flex items-center gap-3 border-b p-3 text-sm last:border-0', !hakVar && 'bg-muted/20')}>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={cn('font-medium', !acik && 'text-muted-foreground')}>{m.name}</span>
                    <Badge variant="outline" className="text-[0.65rem]">{kaynak(m.code, m.is_core)}</Badge>
                    {!hakVar && kayitliAcik && (
                      <Badge variant="outline" className="text-[0.65rem] text-amber-600 dark:text-amber-400">
                        Açık seçili ama hakkı yok
                      </Badge>
                    )}
                  </div>
                </div>
                {acik && (
                  <ModulAyarDialog
                    moduleCode={m.code}
                    moduleName={m.name}
                    current={(tm.get(m.code)?.settings ?? {}) as Record<string, unknown>}
                    features={ozellikler}
                    kaydetFn={kurumModulYapilandir.bind(null, id, m.code)}
                  />
                )}
                <KurumModulKontrol
                  tenantId={id}
                  moduleCode={m.code}
                  moduleName={m.name}
                  isCore={m.is_core}
                  acik={acik}
                  hakVar={hakVar}
                  hediye={addons.get(m.code) === true}
                  ucretli={addons.get(m.code) === false}
                  planda={inPlan.has(m.code)}
                />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
