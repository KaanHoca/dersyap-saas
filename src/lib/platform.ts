import 'server-only'

import { createClient } from '@/lib/supabase/server'

/**
 * Platform (süper-admin) veri erişimi.
 *
 * İlgili RPC'ler (am_i_platform_admin, admin_tenants, ...) migration ile
 * eklendi ancak üretilen Database tipleri henüz onları içermiyor olabilir; bu
 * yüzden çağrılar burada tek noktada tiplenip sarmalanıyor. Migration uygulanıp
 * `pnpm db:types` çalıştırılınca cast'ler kaldırılabilir. Her RPC sunucu
 * tarafında is_platform_admin() ile korunur — yetki denetimi veritabanındadır.
 */

type RpcResult = { data: unknown; error: { message: string; code?: string } | null }
type UntypedRpc = (fn: string, args?: Record<string, unknown>) => Promise<RpcResult>

async function rpc(): Promise<UntypedRpc> {
  const supabase = await createClient()
  return (supabase as unknown as { rpc: UntypedRpc }).rpc.bind(supabase)
}

export type AdminTenant = {
  id: string
  slug: string
  name: string
  status: string
  plan_code: string | null
  plan_name: string | null
  student_count: number
  staff_count: number
  addon_count: number
  created_at: string
}

export type PlatformSummary = {
  tenant_total: number
  trial: number
  active: number
  inactive: number
  mrr: number
}

/** Oturumdaki kullanıcı platform yöneticisi mi? Sayfa geçidi için. */
export async function amIPlatformAdmin(): Promise<boolean> {
  const call = await rpc()
  const { data } = await call('am_i_platform_admin')
  return data === true
}

export async function fetchAdminTenants(): Promise<AdminTenant[]> {
  const call = await rpc()
  const { data, error } = await call('admin_tenants')
  if (error) {
    console.error('Kiracı listesi alınamadı:', error.message)
    return []
  }
  return (data as AdminTenant[] | null) ?? []
}

export async function fetchPlatformSummary(): Promise<PlatformSummary | null> {
  const call = await rpc()
  const { data, error } = await call('admin_platform_summary')
  if (error) {
    console.error('Platform özeti alınamadı:', error.message)
    return null
  }
  return (data as PlatformSummary | null) ?? null
}

/** Mutasyon RPC'si çağırır; hata mesajını normalize eder. */
export async function callAdminRpc(
  fn: string,
  args: Record<string, unknown>,
): Promise<{ error?: string }> {
  const call = await rpc()
  const { error } = await call(fn, args)
  if (error) {
    if (error.code === '42501') return { error: 'Bu işlem için yetkiniz yok.' }
    // Yönetim RPC'leri doğrulama hatalarını Türkçe ve kullanıcıya gösterilecek
    // biçimde yükseltir (ör. "Önce bu modüle bağlı modülleri kapatın: …").
    if (error.code === '22023' || error.code === 'P0001') return { error: error.message || 'Geçersiz değer.' }
    return { error: 'İşlem başarısız oldu.' }
  }
  return {}
}

export type TenantEntitlements = {
  /** Planı, eklentileri, hediyeleri ve bağımlılıklarıyla hak ettiği modüller. */
  entitled: string[]
  /** Hak edilen ve kurumda açık (platformda da aktif) modüller. */
  active: string[]
  /** Kurumda şu an etkin özellikler ("modül.anahtar"). */
  features: string[]
}

export async function fetchTenantEntitlements(tenantId: string): Promise<TenantEntitlements | null> {
  const call = await rpc()
  const { data, error } = await call('admin_tenant_entitlements', { p_tenant_id: tenantId })
  if (error) {
    console.error('Kurum hakları alınamadı:', error.message)
    return null
  }
  const d = (data ?? {}) as Partial<TenantEntitlements>
  return { entitled: d.entitled ?? [], active: d.active ?? [], features: d.features ?? [] }
}
