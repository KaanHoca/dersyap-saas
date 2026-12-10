import 'server-only'

import type { TenantContext } from '@/lib/auth/types'
import { normalizeSettings } from '@/lib/modules/settings'
import { createClient } from '@/lib/supabase/server'
import type { Etki } from './tanim'

type Supabase = Awaited<ReturnType<typeof createClient>>

/** Kurumda şu an etkin modüller (çağrı anındaki durum; istek önbelleği kullanılmaz). */
async function etkinModuller(supabase: Supabase, slug: string): Promise<Set<string>> {
  const { data } = await supabase.rpc('get_tenant_context', { p_slug: slug })
  const ctx = data as TenantContext | null
  return new Set((ctx?.modules ?? []).map((m) => m.code))
}

/**
 * Etkiyi kuruma uygular. Sıra önemli:
 *  1. Kapatılacak modüller (bağımlıları da kapanır),
 *  2. açılacak modüller (gerektirdikleri de açılır),
 *  3. açık kalan modüllerin özellikleri ve ayarları.
 * Her adım veritabanındaki RPC'lerle yapılır; yetki ve bağımlılık denetimi
 * oradadır. Aynı etkiyi tekrar uygulamak sonucu değiştirmez.
 */
export async function etkiyiUygula(context: TenantContext, etki: Etki): Promise<{ error?: string }> {
  const supabase = await createClient()
  const tenantId = context.tenant.id
  let etkin = new Set(context.modules.map((m) => m.code))

  const kapanacak = Object.entries(etki.moduller).filter(([m, on]) => !on && etkin.has(m)).map(([m]) => m)
  const acilacak = Object.entries(etki.moduller).filter(([m, on]) => on && !etkin.has(m)).map(([m]) => m)

  for (const m of kapanacak) {
    const { error } = await supabase.rpc('set_module_enabled', { p_tenant_id: tenantId, p_module: m, p_enabled: false })
    if (error) return { error: `Modül kapatılamadı (${m}).` }
  }
  for (const m of acilacak) {
    const { error } = await supabase.rpc('set_module_enabled', { p_tenant_id: tenantId, p_module: m, p_enabled: true })
    if (error) return { error: `Modül açılamadı (${m}).` }
  }
  if (kapanacak.length || acilacak.length) etkin = await etkinModuller(supabase, context.tenant.slug)

  // Özellik ve ayarları modül modül topla.
  const ozellikler: Record<string, Record<string, boolean>> = {}
  for (const [kod, on] of Object.entries(etki.ozellikler)) {
    const [modul, anahtar] = kod.split('.')
    if (!etkin.has(modul)) continue
    ozellikler[modul] = { ...(ozellikler[modul] ?? {}), [anahtar]: on }
  }
  const ayarModulleri = Object.keys(etki.ayarlar).filter((m) => etkin.has(m))
  const moduller = new Set([...Object.keys(ozellikler), ...ayarModulleri])
  if (moduller.size === 0) return {}

  // set_module_config ayarların tamamını yazar: mevcutlarla birleştir.
  const { data: mevcut } = await supabase
    .from('tenant_modules')
    .select('module_code, settings')
    .eq('tenant_id', tenantId)
    .in('module_code', ayarModulleri.length ? ayarModulleri : ['-'])
  const mevcutAyar = new Map(
    (mevcut ?? []).map((r) => [r.module_code, (r.settings ?? {}) as Record<string, unknown>]),
  )

  for (const modul of moduller) {
    const ayarlar = etki.ayarlar[modul]
      ? normalizeSettings(modul, { ...(mevcutAyar.get(modul) ?? {}), ...etki.ayarlar[modul] })
      : undefined
    const { error } = await supabase.rpc('set_module_config', {
      p_tenant_id: tenantId,
      p_module: modul,
      p_features: ozellikler[modul],
      p_settings: ayarlar as never,
    })
    if (error) return { error: error.code === 'P0001' ? error.message : `Ayarlar kaydedilemedi (${modul}).` }
  }
  return {}
}
