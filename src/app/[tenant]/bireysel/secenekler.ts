import 'server-only'

import { term } from '@/lib/auth/tenant-context'
import type { TenantContext } from '@/lib/auth/types'
import { hasFeature } from '@/lib/modules/features'
import { moduleSetting } from '@/lib/modules/settings'
import { istanbulDateKey } from '@/lib/schedule'
import type { createClient } from '@/lib/supabase/server'
import type { SihirbazSecenekleri } from './bireysel-sihirbaz'

/** Bireysel ders sihirbazının seçenekleri. */
export async function sihirbazSecenekleri(
  supabase: Awaited<ReturnType<typeof createClient>>,
  context: TenantContext,
): Promise<SihirbazSecenekleri> {
  const tid = context.tenant.id
  const showClassroom = hasFeature(context, 'academics.classrooms')
  const [st, sb, te, cr, av] = await Promise.all([
    supabase.from('students').select('id, full_name').eq('tenant_id', tid).is('deleted_at', null)
      .in('status', ['active', 'prospect']).order('full_name'),
    supabase.from('subjects').select('id, name').eq('tenant_id', tid).eq('is_active', true).order('sort_order').order('name'),
    supabase.from('staff').select('id, full_name').eq('tenant_id', tid).eq('staff_type', 'teacher')
      .eq('status', 'active').is('deleted_at', null).order('full_name'),
    showClassroom
      ? supabase.from('classrooms').select('id, name, equipment').eq('tenant_id', tid).eq('is_active', true).order('name')
      : Promise.resolve({ data: [] as { id: string; name: string; equipment: unknown }[] }),
    hasFeature(context, 'hr.availability')
      ? supabase.from('staff_availability').select('staff_id, day_of_week, start_time, end_time').eq('tenant_id', tid)
          .order('day_of_week').order('start_time')
      : Promise.resolve({ data: [] as { staff_id: string; day_of_week: number; start_time: string; end_time: string }[] }),
  ])

  const avail = new Map<string, { day: number; start: string; end: string }[]>()
  for (const a of av.data ?? []) {
    const list = avail.get(a.staff_id) ?? []
    list.push({ day: a.day_of_week, start: a.start_time, end: a.end_time })
    avail.set(a.staff_id, list)
  }

  return {
    students: (st.data ?? []).map((s) => ({ id: s.id, name: s.full_name ?? '—' })),
    subjects: sb.data ?? [],
    teachers: (te.data ?? []).map((t) => ({ id: t.id, name: t.full_name ?? '—', availability: avail.get(t.id) ?? [] })),
    classrooms: (cr.data ?? []).map((r) => ({
      id: r.id,
      name: r.name,
      equipment: Array.isArray(r.equipment) ? (r.equipment as unknown[]).filter((x): x is string => typeof x === 'string') : [],
    })),
    showClassroom,
    showEquipment: hasFeature(context, 'academics.room_equipment'),
    subjectTerm: term(context, 'subject', 'Branş'),
    roomTerm: term(context, 'classroom', 'Derslik'),
    today: istanbulDateKey(new Date()),
    payPerLesson: hasFeature(context, 'lesson_packages.pay_per_lesson'),
    standardFee: Number(moduleSetting<number>(context, 'lesson_packages', 'default_lesson_fee')) || null,
  }
}
