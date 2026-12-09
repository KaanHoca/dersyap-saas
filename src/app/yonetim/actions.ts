'use server'

import { revalidatePath } from 'next/cache'

import { amIPlatformAdmin, callAdminRpc } from '@/lib/platform'

type Sonuc = { error?: string; success?: boolean }

/** Her yönetim action'ı önce platform-admin doğrular (RPC'ler ayrıca korunur). */
async function guard(): Promise<string | null> {
  return (await amIPlatformAdmin()) ? null : 'Bu işlem için yetkiniz yok.'
}

export async function kiraciPlanDegistir(tenantId: string, planCode: string): Promise<Sonuc> {
  const g = await guard()
  if (g) return { error: g }
  const r = await callAdminRpc('admin_set_tenant_plan', { p_tenant_id: tenantId, p_plan_code: planCode })
  if (r.error) return r
  revalidatePath('/yonetim')
  return { success: true }
}

export async function kiraciStatuDegistir(tenantId: string, status: string): Promise<Sonuc> {
  const g = await guard()
  if (g) return { error: g }
  const r = await callAdminRpc('admin_set_tenant_status', { p_tenant_id: tenantId, p_status: status })
  if (r.error) return r
  revalidatePath('/yonetim')
  return { success: true }
}

export async function planGuncelle(
  code: string,
  monthly: number,
  yearly: number,
  maxStudents: number | null,
  maxBranches: number | null,
  maxStaff: number | null,
): Promise<Sonuc> {
  const g = await guard()
  if (g) return { error: g }
  const r = await callAdminRpc('admin_update_plan', {
    p_code: code,
    p_monthly: monthly,
    p_yearly: yearly,
    p_max_students: maxStudents,
    p_max_branches: maxBranches,
    p_max_staff: maxStaff,
  })
  if (r.error) return r
  revalidatePath('/yonetim/planlar')
  revalidatePath('/yonetim')
  return { success: true }
}

export async function eklentiFiyatGuncelle(code: string, monthly: number): Promise<Sonuc> {
  const g = await guard()
  if (g) return { error: g }
  const r = await callAdminRpc('admin_set_module_price', { p_code: code, p_monthly: monthly })
  if (r.error) return r
  revalidatePath('/yonetim/planlar')
  return { success: true }
}

// -----------------------------------------------------------------------------
// Modül kataloğu, özellikler, sektör şablonları, kurum bazında müdahale
// -----------------------------------------------------------------------------

/** Katalog değişikliği hem paneli hem kurum ekranlarını etkiler. */
function katalogYenile() {
  revalidatePath('/yonetim', 'layout')
  revalidatePath('/', 'layout')
}

export async function modulGuncelle(input: {
  code: string
  name: string
  description: string
  isActive: boolean
  isAddon: boolean
  monthlyPrice: number
  sortOrder: number
  plans: string[]
}): Promise<Sonuc> {
  const g = await guard()
  if (g) return { error: g }
  const r = await callAdminRpc('admin_update_module', {
    p_code: input.code,
    p_name: input.name,
    p_description: input.description,
    p_is_active: input.isActive,
    p_is_addon: input.isAddon,
    p_monthly_price: Number.isFinite(input.monthlyPrice) ? input.monthlyPrice : 0,
    p_sort_order: Number.isFinite(input.sortOrder) ? Math.trunc(input.sortOrder) : null,
    p_plans: input.plans,
  })
  if (r.error) return r
  katalogYenile()
  return { success: true }
}

export async function ozellikGuncelle(input: {
  module: string
  key: string
  name: string
  description: string
  isActive: boolean
  defaultEnabled: boolean
  minPlan: string | null
  sortOrder: number
}): Promise<Sonuc> {
  const g = await guard()
  if (g) return { error: g }
  const r = await callAdminRpc('admin_update_feature', {
    p_module: input.module,
    p_key: input.key,
    p_name: input.name,
    p_description: input.description,
    p_is_active: input.isActive,
    p_default_enabled: input.defaultEnabled,
    p_min_plan: input.minPlan || null,
    p_sort_order: Number.isFinite(input.sortOrder) ? Math.trunc(input.sortOrder) : null,
  })
  if (r.error) return r
  katalogYenile()
  return { success: true }
}

export async function sektorGuncelle(input: {
  code: string
  name: string
  description: string
  isActive: boolean
  modules: string[]
  features: Record<string, Record<string, boolean>>
  settings: Record<string, Record<string, unknown>>
  terminology: Record<string, string>
}): Promise<Sonuc> {
  const g = await guard()
  if (g) return { error: g }

  // Ayarlar tanımlara göre normalize edilir; tanımdaki varsayılana eşit olanlar
  // saklanmaz (kurum yine aynı değeri görür, tanım değişirse yeni varsayılanı alır).
  const { normalizeSettings, getModuleSettingDefs } = await import('@/lib/modules/settings')
  const settings: Record<string, Record<string, unknown>> = {}
  for (const [mod, raw] of Object.entries(input.settings)) {
    if (!input.modules.includes(mod)) continue
    const norm = normalizeSettings(mod, raw)
    const defs = getModuleSettingDefs(mod)
    const farkli = Object.fromEntries(
      Object.entries(norm).filter(([k, v]) => defs.find((d) => d.key === k)?.default !== v),
    )
    if (Object.keys(farkli).length) settings[mod] = farkli
  }

  const r = await callAdminRpc('admin_update_tenant_type', {
    p_code: input.code,
    p_name: input.name,
    p_description: input.description,
    p_is_active: input.isActive,
    p_default_modules: input.modules,
    p_default_features: input.features,
    p_default_settings: settings,
    p_terminology: input.terminology,
  })
  if (r.error) return r
  revalidatePath('/yonetim', 'layout')
  return { success: true }
}

export async function kurumModulAcKapa(tenantId: string, module: string, enabled: boolean): Promise<Sonuc> {
  const g = await guard()
  if (g) return { error: g }
  const r = await callAdminRpc('set_module_enabled', { p_tenant_id: tenantId, p_module: module, p_enabled: enabled })
  if (r.error) return r
  katalogYenile()
  return { success: true }
}

export async function kurumHediye(tenantId: string, module: string, gift: boolean): Promise<Sonuc> {
  const g = await guard()
  if (g) return { error: g }
  const r = await callAdminRpc('admin_set_tenant_gift', { p_tenant_id: tenantId, p_module: module, p_gift: gift })
  if (r.error) return r
  katalogYenile()
  return { success: true }
}

export async function kurumModulYapilandir(
  tenantId: string,
  module: string,
  input: { features?: Record<string, boolean>; settings?: Record<string, unknown> },
): Promise<Sonuc> {
  const g = await guard()
  if (g) return { error: g }
  const { normalizeSettings, hasModuleSettings } = await import('@/lib/modules/settings')
  const r = await callAdminRpc('set_module_config', {
    p_tenant_id: tenantId,
    p_module: module,
    p_features: input.features
      ? Object.fromEntries(Object.entries(input.features).map(([k, v]) => [k, v === true]))
      : null,
    p_settings: input.settings && hasModuleSettings(module) ? normalizeSettings(module, input.settings) : null,
  })
  if (r.error) return r
  katalogYenile()
  return { success: true }
}
