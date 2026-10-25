import type { TenantContext } from '@/lib/auth/types'
import { hasFeature } from '@/lib/modules/features'
import { moduleSetting } from '@/lib/modules/settings'
import type { OgrenciFormOzellikleri } from './ogrenci-formu'

/** Öğrenci formunun kurumda açık alan grupları. */
export function ogrenciFormOzellikleri(context: TenantContext): OgrenciFormOzellikleri {
  return {
    identity: hasFeature(context, 'students.identity'),
    studentNo: hasFeature(context, 'students.student_no'),
    schoolInfo: hasFeature(context, 'students.school_info'),
    address: hasFeature(context, 'students.address'),
    source: hasFeature(context, 'students.source'),
  }
}

/** Kimlik numarası zorunlu mu: ayar açık ve kimlik bilgileri özelliği etkin. */
export function kimlikNoZorunlu(context: TenantContext): boolean {
  return (
    hasFeature(context, 'students.identity') &&
    moduleSetting<boolean>(context, 'students', 'require_national_id')
  )
}
