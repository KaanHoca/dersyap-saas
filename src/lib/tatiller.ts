import type { createClient } from '@/lib/supabase/server'

export type GecerliTatil = { name: string; holiday_date: string; is_recurring: boolean }

/**
 * Kurumda geçerli tatiller: kurumun kendi tatilleri + çalıştığını
 * işaretlemediği resmî tatiller (veritabanındaki is_holiday ile aynı kural).
 */
export async function gecerliTatiller(supabase: Awaited<ReturnType<typeof createClient>>, tenantId: string): Promise<GecerliTatil[]> {
  const [tatilRes, istisnaRes] = await Promise.all([
    supabase
      .from('holidays')
      .select('id, tenant_id, name, holiday_date, is_recurring')
      .or(`tenant_id.eq.${tenantId},tenant_id.is.null`)
      .eq('blocks_sessions', true),
    supabase.from('holiday_opt_outs').select('holiday_id').eq('tenant_id', tenantId),
  ])
  const acik = new Set((istisnaRes.data ?? []).map((o) => o.holiday_id))
  return (tatilRes.data ?? [])
    .filter((h) => h.tenant_id || !acik.has(h.id))
    .map(({ name, holiday_date, is_recurring }) => ({ name, holiday_date, is_recurring }))
}
