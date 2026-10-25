'use server'

import { revalidatePath } from 'next/cache'

import { hasPermission, requireTenantContext } from '@/lib/auth/tenant-context'
import { createClient } from '@/lib/supabase/server'

export type CheckoutBilling = {
  type: string
  name: string
  email: string
  phone: string
  tax_office: string
  tax_number: string
  address: string
  city: string
  district: string
}

/**
 * Siparişi tamamlar (ödeme taklit). Fiyat sunucuda checkout_complete RPC'sinde
 * hesaplanır; istemciden gelen tutara güvenilmez. Başarıda sipariş no döner.
 */
export async function siparisTamamla(
  tenantSlug: string,
  payload: {
    planCode: string
    cycle: 'monthly' | 'yearly'
    addonCodes: string[]
    billing: CheckoutBilling
  },
): Promise<{ error?: string; orderId?: string; orderNo?: string }> {
  const context = await requireTenantContext(tenantSlug)
  if (!hasPermission(context, 'core.module.manage')) {
    return { error: 'Bu işlem için yetkiniz yok.' }
  }
  if (!payload.billing.name?.trim()) return { error: 'Fatura adı gerekli.' }
  if (!payload.billing.email?.trim()) return { error: 'Fatura e-postası gerekli.' }

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('checkout_complete', {
    p_tenant_id: context.tenant.id,
    p_plan_code: payload.planCode,
    p_cycle: payload.cycle,
    p_addons: payload.addonCodes,
    p_billing: payload.billing,
  })
  if (error) {
    if (error.code === '42501') return { error: 'Bu işlem için yetkiniz yok.' }
    if (error.code === '22023') return { error: 'Seçimlerinizi kontrol edin.' }
    return { error: 'Sipariş tamamlanamadı. Lütfen tekrar deneyin.' }
  }

  const res = data as { order_id?: string; order_no?: string } | null
  revalidatePath('/', 'layout')
  return { orderId: res?.order_id, orderNo: res?.order_no }
}
