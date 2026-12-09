import 'server-only'

import { term } from '@/lib/auth/tenant-context'
import type { TenantContext } from '@/lib/auth/types'
import { hasFeature } from '@/lib/modules/features'
import type { createClient } from '@/lib/supabase/server'
import type { DersSecenekleri } from './ders-islemleri'

/** Ders işlem dialog'larının ihtiyaç duyduğu seçenekler (öğretmen, oda, özellikler). */
export async function dersSecenekleri(
  supabase: Awaited<ReturnType<typeof createClient>>,
  context: TenantContext,
): Promise<DersSecenekleri> {
  const showTeacher = hasFeature(context, 'academics.teacher_assignment')
  const showClassroom = hasFeature(context, 'academics.classrooms')
  const [t, r] = await Promise.all([
    showTeacher
      ? supabase.from('staff').select('id, full_name').eq('tenant_id', context.tenant.id)
          .eq('staff_type', 'teacher').is('deleted_at', null).order('full_name')
      : Promise.resolve({ data: [] as { id: string; full_name: string | null }[] }),
    showClassroom
      ? supabase.from('classrooms').select('id, name').eq('tenant_id', context.tenant.id)
          .eq('is_active', true).order('name')
      : Promise.resolve({ data: [] as { id: string; name: string }[] }),
  ])
  return {
    teachers: (t.data ?? []).map((x) => ({ id: x.id, name: x.full_name ?? '—' })),
    classrooms: r.data ?? [],
    showTeacher,
    showClassroom,
    cancellation: hasFeature(context, 'scheduling.cancellation'),
    makeup: hasFeature(context, 'scheduling.makeup'),
    roomTerm: term(context, 'classroom', 'Derslik'),
  }
}
