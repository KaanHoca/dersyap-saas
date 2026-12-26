'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { hasPermission, requireTenantContext } from '@/lib/auth/tenant-context'
import { normalizePhone } from '@/lib/format'
import { createClient } from '@/lib/supabase/server'
import { temaKodu } from '@/lib/tema'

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

type Sonuc = { error?: string; success?: boolean }

/**
 * Modül/özellik RPC hatasını kullanıcı mesajına çevirir. RPC'lerin kendi
 * fırlattığı (P0001, 22023) mesajlar Türkçe ve gösterilebilir; diğerleri değil.
 */
function rpcHatasi(error: { code?: string; message: string }, varsayilan: string): string {
  if (error.code === '42501' || error.code === 'PGRST301') return 'Bu işlem için yetkiniz yok.'
  if (error.code === 'P0001' || error.code === '22023') return error.message
  console.error(varsayilan, error.message)
  return varsayilan
}

/**
 * Bir modülü açar/kapatır. Hak kontrolü, bağımlılıkların açılması ve bağımlı
 * modüllerin kapanması veritabanında (set_module_enabled) yapılır.
 */
export async function modulDegistir(
  tenantSlug: string,
  moduleCode: string,
  enable: boolean,
): Promise<Sonuc> {
  const context = await requireTenantContext(tenantSlug)
  if (!hasPermission(context, 'core.module.manage')) return { error: 'Bu işlem için yetkiniz yok.' }

  const supabase = await createClient()
  const { error } = await supabase.rpc('set_module_enabled', {
    p_tenant_id: context.tenant.id,
    p_module: moduleCode,
    p_enabled: enable,
  })
  if (error) return { error: rpcHatasi(error, enable ? 'Modül açılamadı.' : 'Modül kapatılamadı.') }

  revalidatePath('/', 'layout')
  return { success: true }
}

/**
 * Eklentiyi kaldırır (iptal). Eklenti eklemek yalnızca satın alma akışından
 * (checkout_complete) mümkün; Ayarlar'daki "Ekle" düğmesi oraya yönlendirir.
 */
export async function eklentiKaldir(tenantSlug: string, moduleCode: string): Promise<Sonuc> {
  const context = await requireTenantContext(tenantSlug)
  if (!hasPermission(context, 'core.module.manage')) return { error: 'Bu işlem için yetkiniz yok.' }

  const supabase = await createClient()
  const { error } = await supabase.rpc('remove_tenant_addon', {
    p_tenant_id: context.tenant.id,
    p_module: moduleCode,
  })
  if (error) return { error: rpcHatasi(error, 'Eklenti kaldırılamadı.') }

  revalidatePath('/', 'layout')
  return { success: true }
}

/**
 * Bir modülün özellik seçimlerini ve ayarlarını kaydeder. Ayarlar registry'ye
 * göre normalize edilir (tip/aralık/seçenek); özelliklerin geçerliliği, plan
 * kapsamı ve bağımlılıkları veritabanında (set_module_config) denetlenir.
 */
export async function modulYapilandir(
  tenantSlug: string,
  moduleCode: string,
  input: { features?: Record<string, boolean>; settings?: Record<string, unknown> },
): Promise<Sonuc> {
  const context = await requireTenantContext(tenantSlug)
  if (!hasPermission(context, 'core.module.manage')) return { error: 'Bu işlem için yetkiniz yok.' }

  const { normalizeSettings, hasModuleSettings } = await import('@/lib/modules/settings')
  const settings =
    input.settings && hasModuleSettings(moduleCode)
      ? (normalizeSettings(moduleCode, input.settings) as Record<string, boolean | number | string>)
      : undefined
  const features = input.features
    ? Object.fromEntries(Object.entries(input.features).map(([k, v]) => [k, v === true]))
    : undefined

  const supabase = await createClient()
  const { error } = await supabase.rpc('set_module_config', {
    p_tenant_id: context.tenant.id,
    p_module: moduleCode,
    p_features: features,
    p_settings: settings,
  })
  if (error) return { error: rpcHatasi(error, 'Ayarlar kaydedilemedi.') }

  revalidatePath('/', 'layout')
  return { success: true }
}

export async function temaDegistir(tenantSlug: string, tema: string): Promise<{ error?: string }> {
  const kod = temaKodu(tema)
  if (kod !== tema) return { error: 'Geçersiz tema.' }

  const context = await requireTenantContext(tenantSlug)
  if (!hasPermission(context, 'core.tenant.update')) {
    return { error: 'Bu işlem için yetkiniz yok.' }
  }
  const supabase = await createClient()
  const { error } = await supabase.from('tenants').update({ theme: kod }).eq('id', context.tenant.id)
  if (error) {
    console.error('Tema kaydedilemedi:', error.message)
    return { error: 'Tema kaydedilemedi.' }
  }

  revalidatePath(`/${tenantSlug}`, 'layout')
  return {}
}
