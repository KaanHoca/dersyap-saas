'use server'

import { revalidatePath } from 'next/cache'

import { amIPlatformAdmin, callAdminRpc } from '@/lib/platform'

type Sonuc = { error?: string; success?: boolean }

/** Her yönetim action'ı önce platform-admin doğrular (RPC'ler ayrıca korunur). */
async function guard(): Promise<string | null> {
  return (await amIPlatformAdmin()) ? null : 'Bu işlem için yetkiniz yok.'
}

export async function kiraciPlanDegistir(tenantId: string, planCode: string): Promise<Sonuc> {
  const g = await guard()
  if (g) return { error: g }
  const r = await callAdminRpc('admin_set_tenant_plan', { p_tenant_id: tenantId, p_plan_code: planCode })
  if (r.error) return r
  revalidatePath('/yonetim')
  return { success: true }
}

export async function kiraciStatuDegistir(tenantId: string, status: string): Promise<Sonuc> {
  const g = await guard()
  if (g) return { error: g }
  const r = await callAdminRpc('admin_set_tenant_status', { p_tenant_id: tenantId, p_status: status })
  if (r.error) return r
  revalidatePath('/yonetim')
  return { success: true }
}

export async function planGuncelle(
  code: string,
  monthly: number,
  yearly: number,
  maxStudents: number | null,
  maxBranches: number | null,
  maxStaff: number | null,
): Promise<Sonuc> {
  const g = await guard()
  if (g) return { error: g }
  const r = await callAdminRpc('admin_update_plan', {
    p_code: code,
    p_monthly: monthly,
    p_yearly: yearly,
    p_max_students: maxStudents,
    p_max_branches: maxBranches,
    p_max_staff: maxStaff,
  })
  if (r.error) return r
  revalidatePath('/yonetim/planlar')
  revalidatePath('/yonetim')
  return { success: true }
}

export async function eklentiFiyatGuncelle(code: string, monthly: number): Promise<Sonuc> {
  const g = await guard()
  if (g) return { error: g }
  const r = await callAdminRpc('admin_set_module_price', { p_code: code, p_monthly: monthly })
  if (r.error) return r
  revalidatePath('/yonetim/planlar')
  return { success: true }
}
