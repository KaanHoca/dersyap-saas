/** Kurum tipine göre değişen arayüz sözcükleri. */
export type Terminology = {
  class_group?: string
  session?: string
  course?: string
  classroom?: string
  subject?: string
  student?: string
}

export type TenantSummary = {
  id: string
  slug: string
  name: string
  logo_url: string | null
  tenant_type: string
  status: TenantStatus
  member_type: MemberType
  title: string | null
}

export type TenantStatus =
  | 'trial'
  | 'active'
  | 'past_due'
  | 'suspended'
  | 'cancelled'

export type MemberType = 'staff' | 'guardian' | 'student'

export type TenantContext = {
  tenant: {
    id: string
    slug: string
    name: string
    tenant_type: string
    logo_url: string | null
    timezone: string
    locale: string
    currency: string
    status: TenantStatus
    trial_ends_at: string | null
    trial_days_left: number | null
    settings: Record<string, unknown>
  }
  terminology: Terminology
  membership: {
    id: string
    branch_id: string | null
    member_type: MemberType
    title: string | null
  }
  roles: Array<{ code: string; name: string; grants_all: boolean }>
  permissions: string[]
  modules: Array<{
    code: string
    name: string
    icon: string | null
    base_route: string | null
    category: string
    settings: Record<string, unknown>
  }>
  /** Etkin özellikler ("modül.anahtar"); bkz. src/lib/modules/features.ts */
  features: string[]
}
