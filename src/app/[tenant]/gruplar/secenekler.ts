import type { TenantContext } from '@/lib/auth/types'
import { hasFeature } from '@/lib/modules/features'
import type { createClient } from '@/lib/supabase/server'

/** Grup formunun kurumda açık alan grupları. */
export type GrupFormOzellikleri = {
  teacher: boolean
  classroom: boolean
  dates: boolean
  capacity: boolean
}

export function grupFormOzellikleri(context: TenantContext): GrupFormOzellikleri {
  return {
    teacher: hasFeature(context, 'academics.teacher_assignment'),
    classroom: hasFeature(context, 'academics.classrooms'),
    dates: hasFeature(context, 'academics.group_dates'),
    capacity: hasFeature(context, 'academics.capacity'),
  }
}

/**
 * Grup formunun ihtiyaç duyduğu seçenek listeleri ve açık alanları. Kapalı
 * özelliğin listesi hiç sorgulanmaz.
 */
export async function grupFormSecenekleri(
  supabase: Awaited<ReturnType<typeof createClient>>,
  context: TenantContext,
) {
  const tenantId = context.tenant.id
  const ozellikler = grupFormOzellikleri(context)
  const [courses, teachers, classrooms, branches] = await Promise.all([
    supabase.from('courses').select('id, name').eq('tenant_id', tenantId).eq('is_active', true).order('name'),
    ozellikler.teacher
      ? supabase
          .from('staff')
          .select('id, full_name')
          .eq('tenant_id', tenantId)
          .eq('staff_type', 'teacher')
          .is('deleted_at', null)
          .order('full_name')
      : Promise.resolve({ data: [] as { id: string; full_name: string | null }[] }),
    ozellikler.classroom
      ? supabase.from('classrooms').select('id, name').eq('tenant_id', tenantId).eq('is_active', true).order('name')
      : Promise.resolve({ data: [] as { id: string; name: string }[] }),
    supabase.from('branches').select('id, name').eq('tenant_id', tenantId).is('deleted_at', null).eq('is_active', true).order('name'),
  ])
  return {
    courses: courses.data ?? [],
    teachers: (teachers.data ?? []).map((t) => ({ id: t.id, name: t.full_name ?? '—' })),
    classrooms: classrooms.data ?? [],
    branches: branches.data ?? [],
    ozellikler,
  }
}
