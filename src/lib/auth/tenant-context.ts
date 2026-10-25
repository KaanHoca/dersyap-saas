import { cache } from 'react'
import { notFound, redirect } from 'next/navigation'

import { hasFeature, type FeatureCode } from '@/lib/modules/features'
import { createClient } from '@/lib/supabase/server'
import type { TenantContext, TenantSummary } from './types'

/**
 * Oturumdaki kullanıcı. Doğrulama sunucuda yapılır: getUser() token'ı Supabase'e
 * doğrulatır, getSession() ise yalnızca çerezi okur ve sahte olabilir.
 *
 * cache() sayesinde aynı istek içinde kaç kez çağrılırsa çağrılsın tek sorgu
 * gider.
 */
export const getCurrentUser = cache(async () => {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  return user
})

export const getMyTenants = cache(async (): Promise<TenantSummary[]> => {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('get_my_tenants')

  if (error) {
    console.error('Kurum listesi alınamadı:', error.message)
    return []
  }
  return (data ?? []) as TenantSummary[]
})

/**
 * Kurum bağlamını getirir. Kullanıcı o kurumun üyesi değilse RLS satırı
 * gizler ve null döner — yani yetkisiz erişim burada sessizce boşa çıkar.
 */
export const getTenantContext = cache(
  async (slug: string): Promise<TenantContext | null> => {
    const supabase = await createClient()
    const { data, error } = await supabase.rpc('get_tenant_context', {
      p_slug: slug,
    })

    if (error) {
      console.error('Kurum bağlamı alınamadı:', error.message)
      return null
    }
    return (data as TenantContext | null) ?? null
  },
)

/** Bağlam yoksa 404. Panel sayfalarının tamamı bunu kullanır. */
export async function requireTenantContext(slug: string): Promise<TenantContext> {
  const context = await getTenantContext(slug)
  if (!context) {
    notFound()
  }
  return context
}

export function hasPermission(
  context: TenantContext,
  permission: string,
): boolean {
  return context.permissions.includes(permission)
}

export function hasAnyPermission(
  context: TenantContext,
  permissions: string[],
): boolean {
  return permissions.some((permission) => context.permissions.includes(permission))
}

export function isModuleEnabled(context: TenantContext, code: string): boolean {
  return context.modules.some((module) => module.code === code)
}

/**
 * Kurum bağlamı + modül kapısı. Modül kapalıysa (ya da plan kapsamıyorsa)
 * 404. Modül rotalarının layout'ları ve o modülün server action'ları bunu
 * kullanır: menüden gizlemek yetmez, URL ile de erişilememeli.
 */
export async function requireModuleContext(
  slug: string,
  moduleCode: string,
): Promise<TenantContext> {
  const context = await requireTenantContext(slug)
  if (!isModuleEnabled(context, moduleCode)) {
    notFound()
  }
  return context
}

/** Özellik kapalıysa 404. Yalnızca bir özelliğe ait ekranlar için. */
export function requireFeature(context: TenantContext, feature: FeatureCode): void {
  if (!hasFeature(context, feature)) {
    notFound()
  }
}

/**
 * Yetkisiz erişimde panele geri gönderir.
 *
 * Not: bu yalnızca arayüz katmanı. Asıl koruma RLS'te; buradaki kontrol
 * kullanıcıya erişemeyeceği bir ekranı hiç göstermemek için var.
 */
export function requirePermission(
  context: TenantContext,
  permission: string,
): void {
  if (!hasPermission(context, permission)) {
    redirect(`/${context.tenant.slug}`)
  }
}

/**
 * Kurum tipine göre sözcük seçer: dershanede "Sınıf", spor okulunda "Takım".
 */
export function term(
  context: TenantContext,
  key: keyof TenantContext['terminology'],
  fallback: string,
): string {
  return context.terminology[key] ?? fallback
}
