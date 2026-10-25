import type { createClient } from '@/lib/supabase/server'

type Supa = Awaited<ReturnType<typeof createClient>>

/** Plan limitine tabi sayılabilir kaynaklar. */
export type LimitliKaynak = 'students' | 'staff' | 'branches'

const KAYNAK: Record<
  LimitliKaynak,
  { table: 'students' | 'staff' | 'branches'; column: 'max_students' | 'max_staff' | 'max_branches'; etiket: string }
> = {
  students: { table: 'students', column: 'max_students', etiket: 'öğrenci' },
  staff: { table: 'staff', column: 'max_staff', etiket: 'personel' },
  branches: { table: 'branches', column: 'max_branches', etiket: 'şube' },
}

/**
 * Plan kaynağı limiti denetimi. Deneme sürümünde ve sınırsız planlarda serbest
 * (null döner); aktif abonelikte limit dolmuşsa yükseltmeye yönlendiren mesaj
 * döner. Yumuşak denetim: uygulama katmanında; kesin kota ileride tetikleyiciyle.
 */
export async function planLimitiAsildiMi(
  supabase: Supa,
  tenantId: string,
  kaynak: LimitliKaynak,
): Promise<string | null> {
  const { table, column, etiket } = KAYNAK[kaynak]

  const { data: t } = await supabase
    .from('tenants')
    .select('status, plan_code')
    .eq('id', tenantId)
    .single()

  if (!t || t.status === 'trial' || !t.plan_code) return null

  const { data: plan } = await supabase
    .from('plans')
    .select('name, max_students, max_staff, max_branches')
    .eq('code', t.plan_code)
    .single()

  const limit = plan?.[column]
  if (!limit) return null // sınırsız ya da plan bulunamadı

  const { count } = await supabase
    .from(table)
    .select('*', { count: 'exact', head: true })
    .eq('tenant_id', tenantId)
    .is('deleted_at', null)

  if ((count ?? 0) >= limit) {
    return `"${plan!.name}" planının ${limit} ${etiket} sınırına ulaştınız. Daha fazla ${etiket} eklemek için planınızı yükseltin.`
  }
  return null
}
