'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { hasPermission, requireModuleContext } from '@/lib/auth/tenant-context'
import { normalizePhone } from '@/lib/format'
import { createClient } from '@/lib/supabase/server'
import { planLimitiAsildiMi } from '@/lib/plan-limits'
import { hasFeature, ozellikKolonlari } from '@/lib/modules/features'
import { gunleriAyikla, moduleSetting } from '@/lib/modules/settings'
import type { TenantContext } from '@/lib/auth/types'
import { isValidTcKimlik } from '@/lib/validation/tc-kimlik'

export type PersonelFormState = {
  error?: string
  fieldErrors?: Record<string, string>
  success?: boolean
}

const bosNull = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? null : v)

const schema = z.object({
  firstName: z.string().trim().min(2, 'Ad en az 2 karakter olmalı.').max(80),
  lastName: z.string().trim().min(2, 'Soyad en az 2 karakter olmalı.').max(80),
  staffType: z.enum(['teacher', 'admin', 'management', 'support']),
  employmentType: z.enum(['full_time', 'part_time', 'hourly', 'contract', 'freelance']),
  title: z.preprocess(bosNull, z.string().trim().max(80).nullable()),
  phone: z.preprocess(bosNull, z.string().trim().max(20).nullable()),
  email: z.preprocess(bosNull, z.email({ message: 'Geçerli e-posta girin.' }).nullable()),
  nationalId: z.preprocess(
    bosNull,
    z.string().trim().refine(isValidTcKimlik, 'Geçersiz T.C. kimlik numarası.').nullable(),
  ),
  hireDate: z.preprocess(bosNull, z.iso.date().nullable()),
  status: z.enum(['active', 'on_leave', 'left']),
  offDays: z.array(z.number().int().min(1).max(7)).max(7),
})

function parse(fd: FormData) {
  return schema.safeParse({
    firstName: fd.get('firstName'),
    lastName: fd.get('lastName'),
    staffType: fd.get('staffType') ?? 'teacher',
    employmentType: fd.get('employmentType') ?? 'full_time',
    title: fd.get('title'),
    phone: fd.get('phone'),
    email: fd.get('email'),
    nationalId: fd.get('nationalId'),
    hireDate: fd.get('hireDate'),
    status: fd.get('status') ?? 'active',
    offDays: gunleriAyikla(fd.get('offDays')),
  })
}

function fieldErrors(e: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {}
  for (const i of e.issues) {
    const f = i.path[0]
    if (typeof f === 'string' && !out[f]) out[f] = i.message
  }
  return out
}

/** Kapalı özelliklerin kolonları yazılmaz; gizli veri korunur. */
function toRow(context: TenantContext, d: z.infer<typeof schema>) {
  return ozellikKolonlari(context, {
    first_name: d.firstName,
    last_name: d.lastName,
    staff_type: d.staffType,
    employment_type: d.employmentType,
    title: d.title,
    phone: normalizePhone(d.phone),
    email: d.email,
    national_id: d.nationalId,
    hire_date: d.hireDate,
    status: d.status,
    off_days: d.offDays,
  }, {
    'hr.identity': ['national_id'],
    'hr.employment': ['employment_type', 'hire_date'],
  })
}

/** Kimlik numarası zorunluluğu yalnızca kimlik özelliği açıkken uygulanır. */
function kimlikEksik(context: TenantContext, d: z.infer<typeof schema>): boolean {
  return (
    hasFeature(context, 'hr.identity') &&
    moduleSetting<boolean>(context, 'hr', 'require_national_id') &&
    !d.nationalId
  )
}

export async function personelEkle(
  tenantSlug: string,
  _p: PersonelFormState,
  fd: FormData,
): Promise<PersonelFormState> {
  const parsed = parse(fd)
  if (!parsed.success) return { error: 'Formu kontrol edin.', fieldErrors: fieldErrors(parsed.error) }

  const context = await requireModuleContext(tenantSlug, 'hr')
  if (!hasPermission(context, 'hr.staff.manage')) return { error: 'Bu işlem için yetkiniz yok.' }

  if (kimlikEksik(context, parsed.data)) {
    return { error: 'Formu kontrol edin.', fieldErrors: { nationalId: 'T.C. Kimlik No zorunlu.' } }
  }

  const supabase = await createClient()

  const limitMesaji = await planLimitiAsildiMi(supabase, context.tenant.id, 'staff')
  if (limitMesaji) return { error: limitMesaji }

  const { error } = await supabase.from('staff').insert({ tenant_id: context.tenant.id, ...toRow(context, parsed.data) })
  if (error) {
    if (error.code === '42501' || error.code === 'PGRST301') return { error: 'Bu işlem için yetkiniz yok.' }
    return { error: 'Personel eklenemedi.' }
  }
  revalidatePath(`/${tenantSlug}/personel`)
  return { success: true }
}

export async function personelGuncelle(
  tenantSlug: string,
  personelId: string,
  _p: PersonelFormState,
  fd: FormData,
): Promise<PersonelFormState> {
  const parsed = parse(fd)
  if (!parsed.success) return { error: 'Formu kontrol edin.', fieldErrors: fieldErrors(parsed.error) }

  const context = await requireModuleContext(tenantSlug, 'hr')
  if (!hasPermission(context, 'hr.staff.manage')) return { error: 'Bu işlem için yetkiniz yok.' }

  if (kimlikEksik(context, parsed.data)) {
    return { error: 'Formu kontrol edin.', fieldErrors: { nationalId: 'T.C. Kimlik No zorunlu.' } }
  }

  const supabase = await createClient()
  const { error } = await supabase
    .from('staff')
    .update(toRow(context, parsed.data))
    .eq('id', personelId)
    .eq('tenant_id', context.tenant.id)
  if (error) {
    if (error.code === '42501' || error.code === 'PGRST301') return { error: 'Bu işlem için yetkiniz yok.' }
    return { error: 'Personel güncellenemedi.' }
  }
  revalidatePath(`/${tenantSlug}/personel`)
  return { success: true }
}

export async function personelArsivle(
  tenantSlug: string,
  personelId: string,
): Promise<{ error?: string; success?: boolean }> {
  const context = await requireModuleContext(tenantSlug, 'hr')
  if (!hasPermission(context, 'hr.staff.manage')) return { error: 'Bu işlem için yetkiniz yok.' }
  const supabase = await createClient()
  const { error } = await supabase
    .from('staff')
    .update({ deleted_at: new Date().toISOString(), status: 'left' })
    .eq('id', personelId)
    .eq('tenant_id', context.tenant.id)
  if (error) return { error: 'Personel arşivlenemedi.' }
  revalidatePath(`/${tenantSlug}/personel`)
  return { success: true }
}
