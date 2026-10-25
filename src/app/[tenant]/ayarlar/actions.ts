'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { hasPermission, requireTenantContext } from '@/lib/auth/tenant-context'
import { normalizePhone } from '@/lib/format'
import { createClient } from '@/lib/supabase/server'

export type AyarFormState = {
  error?: string
  fieldErrors?: Record<string, string>
  success?: boolean
}

const bosNull = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? null : v)

const tenantSchema = z.object({
  name: z.string().trim().min(2, 'Kurum adı en az 2 karakter olmalı.').max(120),
  legalName: z.preprocess(bosNull, z.string().trim().max(160).nullable()),
  email: z.preprocess(bosNull, z.email({ message: 'Geçerli e-posta girin.' }).nullable()),
  phone: z.preprocess(bosNull, z.string().trim().max(20).nullable()),
  website: z.preprocess(bosNull, z.string().trim().max(160).nullable()),
  taxOffice: z.preprocess(bosNull, z.string().trim().max(80).nullable()),
  taxNumber: z.preprocess(bosNull, z.string().trim().max(20).nullable()),
  address: z.preprocess(bosNull, z.string().trim().max(400).nullable()),
  city: z.preprocess(bosNull, z.string().trim().max(80).nullable()),
  district: z.preprocess(bosNull, z.string().trim().max(80).nullable()),
})

export async function kurumGuncelle(
  tenantSlug: string,
  _p: AyarFormState,
  fd: FormData,
): Promise<AyarFormState> {
  const parsed = tenantSchema.safeParse({
    name: fd.get('name'),
    legalName: fd.get('legalName'),
    email: fd.get('email'),
    phone: fd.get('phone'),
    website: fd.get('website'),
    taxOffice: fd.get('taxOffice'),
    taxNumber: fd.get('taxNumber'),
    address: fd.get('address'),
    city: fd.get('city'),
    district: fd.get('district'),
  })

  if (!parsed.success) {
    const out: Record<string, string> = {}
    for (const i of parsed.error.issues) {
      const f = i.path[0]
      if (typeof f === 'string' && !out[f]) out[f] = i.message
    }
    return { error: 'Formu kontrol edin.', fieldErrors: out }
  }

  const context = await requireTenantContext(tenantSlug)
  if (!hasPermission(context, 'core.tenant.update')) {
    return { error: 'Bu işlem için yetkiniz yok.' }
  }
  const supabase = await createClient()
  const d = parsed.data

  const { error } = await supabase
    .from('tenants')
    .update({
      name: d.name,
      legal_name: d.legalName,
      email: d.email,
      phone: normalizePhone(d.phone),
      website: d.website,
      tax_office: d.taxOffice,
      tax_number: d.taxNumber,
      address: d.address,
      city: d.city,
      district: d.district,
    })
    .eq('id', context.tenant.id)

  if (error) {
    if (error.code === '42501' || error.code === 'PGRST301') return { error: 'Bu işlem için yetkiniz yok.' }
    return { error: 'Kaydedilemedi. Lütfen tekrar deneyin.' }
  }

  revalidatePath('/', 'layout')
  return { success: true }
}

/**
 * Bir modülü açar/kapatır. Çekirdek modüller (is_core) kapatılamaz. Bağımlı
 * modül açılırken bağımlılıkları da otomatik açılır (ör. scheduling → academics).
 */
export async function modulDegistir(
  tenantSlug: string,
  moduleCode: string,
  enable: boolean,
): Promise<{ error?: string; success?: boolean }> {
  const context = await requireTenantContext(tenantSlug)
  if (!hasPermission(context, 'core.module.manage')) return { error: 'Bu işlem için yetkiniz yok.' }
  const supabase = await createClient()

  // Modül tanımını al (is_core, depends_on)
  const { data: mod } = await supabase
    .from('modules')
    .select('code, is_core, depends_on')
    .eq('code', moduleCode)
    .single()

  if (!mod) return { error: 'Modül bulunamadı.' }
  if (mod.is_core && !enable) return { error: 'Çekirdek modüller kapatılamaz.' }

  // Açarken hak kontrolü: trial'da her şey açık; aksi halde çekirdek ya da
  // planın/eklentinin kapsamında olmalı. (private.entitled_modules PostgREST'e
  // açık olmadığı için public tablolarla doğrudan kontrol ediliyor.)
  if (enable && !mod.is_core) {
    const { data: t } = await supabase
      .from('tenants')
      .select('status, plan_code')
      .eq('id', context.tenant.id)
      .single()

    let entitled = t?.status === 'trial'
    if (!entitled) {
      const [{ count: inPlan }, { count: inAddon }] = await Promise.all([
        supabase.from('plan_modules').select('*', { count: 'exact', head: true }).eq('plan_code', t?.plan_code ?? '').eq('module_code', moduleCode),
        supabase.from('tenant_addons').select('*', { count: 'exact', head: true }).eq('tenant_id', context.tenant.id).eq('module_code', moduleCode),
      ])
      entitled = (inPlan ?? 0) > 0 || (inAddon ?? 0) > 0
    }
    if (!entitled) {
      return { error: 'Bu modül planınıza dahil değil. Plan yükseltin veya eklenti olarak ekleyin.' }
    }
  }

  if (enable) {
    // Bağımlılıkları da aç
    const codes = [moduleCode, ...((mod.depends_on as string[]) ?? [])]
    const rows = codes.map((code) => ({
      tenant_id: context.tenant.id,
      module_code: code,
      is_enabled: true,
    }))
    const { error } = await supabase
      .from('tenant_modules')
      .upsert(rows, { onConflict: 'tenant_id,module_code' })
    if (error) {
      if (error.code === '42501' || error.code === 'PGRST301') return { error: 'Bu işlem için yetkiniz yok.' }
      return { error: 'Modül açılamadı.' }
    }
  } else {
    const { error } = await supabase
      .from('tenant_modules')
      .update({ is_enabled: false })
      .eq('tenant_id', context.tenant.id)
      .eq('module_code', moduleCode)
    if (error) {
      if (error.code === '42501' || error.code === 'PGRST301') return { error: 'Bu işlem için yetkiniz yok.' }
      return { error: 'Modül kapatılamadı.' }
    }
  }

  revalidatePath('/', 'layout')
  return { success: true }
}

/**
 * Kiracının planını değiştirir. Ödeme entegrasyonu gelene kadar ücretsiz
 * (mekanizma hazır; faturalama toggle'ı ödemeye bağlayacak). Plan düşerse
 * reconcile ile hak edilmeyen modüller kapanır.
 */
export async function planDegistir(
  tenantSlug: string,
  planCode: string,
): Promise<{ error?: string; success?: boolean }> {
  const context = await requireTenantContext(tenantSlug)
  if (!hasPermission(context, 'core.module.manage')) return { error: 'Bu işlem için yetkiniz yok.' }
  const supabase = await createClient()

  // Plan geçerli mi
  const { data: plan } = await supabase.from('plans').select('code').eq('code', planCode).eq('is_active', true).single()
  if (!plan) return { error: 'Geçersiz plan.' }

  const { error } = await supabase.from('tenants').update({ plan_code: planCode }).eq('id', context.tenant.id)
  if (error) {
    if (error.code === '42501' || error.code === 'PGRST301') return { error: 'Bu işlem için yetkiniz yok.' }
    return { error: 'Plan değiştirilemedi.' }
  }
  // Hak edilmeyen aktivasyonları kapat
  await supabase.rpc('reconcile_tenant_modules', { p_tenant_id: context.tenant.id })
  revalidatePath('/', 'layout')
  return { success: true }
}

/** Eklenti modül ekler/kaldırır. Kaldırınca reconcile ile aktivasyon kapanır. */
export async function eklentiDegistir(
  tenantSlug: string,
  moduleCode: string,
  add: boolean,
): Promise<{ error?: string; success?: boolean }> {
  const context = await requireTenantContext(tenantSlug)
  if (!hasPermission(context, 'core.module.manage')) return { error: 'Bu işlem için yetkiniz yok.' }
  const supabase = await createClient()

  if (add) {
    const { error } = await supabase
      .from('tenant_addons')
      .upsert({ tenant_id: context.tenant.id, module_code: moduleCode }, { onConflict: 'tenant_id,module_code' })
    if (error) {
      if (error.code === '42501' || error.code === 'PGRST301') return { error: 'Bu işlem için yetkiniz yok.' }
      return { error: 'Eklenti eklenemedi.' }
    }
  } else {
    const { error } = await supabase
      .from('tenant_addons')
      .delete()
      .eq('tenant_id', context.tenant.id)
      .eq('module_code', moduleCode)
    if (error) return { error: 'Eklenti kaldırılamadı.' }
    await supabase.rpc('reconcile_tenant_modules', { p_tenant_id: context.tenant.id })
  }
  revalidatePath('/', 'layout')
  return { success: true }
}

/**
 * Bir modülün kurum-bazlı ayarlarını kaydeder. Değerler registry'ye göre
 * normalize edilir (tip/aralık/seçenek doğrulaması) ve tenant_modules.settings'e
 * yazılır. Ayar değişince menü/davranış tazelensin diye layout revalidate edilir.
 */
export async function modulAyarKaydet(
  tenantSlug: string,
  moduleCode: string,
  values: Record<string, unknown>,
): Promise<{ error?: string; success?: boolean }> {
  const context = await requireTenantContext(tenantSlug)
  if (!hasPermission(context, 'core.module.manage')) return { error: 'Bu işlem için yetkiniz yok.' }

  const { normalizeSettings, hasModuleSettings } = await import('@/lib/modules/settings')
  if (!hasModuleSettings(moduleCode)) return { error: 'Bu modülün özelleştirilebilir ayarı yok.' }

  const settings = normalizeSettings(moduleCode, values) as Record<string, boolean | number | string>
  const supabase = await createClient()
  const { error } = await supabase
    .from('tenant_modules')
    .update({ settings })
    .eq('tenant_id', context.tenant.id)
    .eq('module_code', moduleCode)
  if (error) {
    if (error.code === '42501' || error.code === 'PGRST301') return { error: 'Bu işlem için yetkiniz yok.' }
    return { error: 'Ayarlar kaydedilemedi.' }
  }
  revalidatePath('/', 'layout')
  return { success: true }
}
