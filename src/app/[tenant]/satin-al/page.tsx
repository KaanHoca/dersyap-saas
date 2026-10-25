import { notFound } from 'next/navigation'

import { hasPermission, requireTenantContext } from '@/lib/auth/tenant-context'
import { createClient } from '@/lib/supabase/server'
import { CheckoutWizard, type CheckoutPlan } from './checkout-wizard'

export const metadata = { title: 'Satın Al' }

export default async function SatinAlPage({ params, searchParams }: PageProps<'/[tenant]/satin-al'>) {
  const { tenant: slug } = await params
  const sp = await searchParams
  const context = await requireTenantContext(slug)

  if (!hasPermission(context, 'core.module.manage')) notFound()

  const tenantId = context.tenant.id
  const supabase = await createClient()
  const [plansRes, planModulesRes, addonsRes, tenantRes] = await Promise.all([
    supabase.from('plans')
      .select('code, name, description, monthly_price, yearly_price, max_students, max_branches, max_staff, sort_order')
      .eq('is_active', true).eq('is_public', true).order('sort_order'),
    supabase.from('plan_modules').select('plan_code, module_code'),
    supabase.from('modules')
      .select('code, name, description, monthly_price')
      .eq('is_addon', true).eq('is_active', true).order('sort_order'),
    supabase.from('tenants')
      .select('name, legal_name, email, phone, tax_office, tax_number, address, city, district, plan_code, status')
      .eq('id', tenantId).single(),
  ])

  const byPlan = new Map<string, string[]>()
  for (const pm of planModulesRes.data ?? []) {
    if (!byPlan.has(pm.plan_code)) byPlan.set(pm.plan_code, [])
    byPlan.get(pm.plan_code)!.push(pm.module_code)
  }

  const plans: CheckoutPlan[] = (plansRes.data ?? []).map((p) => ({
    code: p.code,
    name: p.name,
    description: p.description,
    monthly_price: Number(p.monthly_price),
    yearly_price: p.yearly_price != null ? Number(p.yearly_price) : null,
    max_students: p.max_students,
    max_branches: p.max_branches,
    max_staff: p.max_staff,
    moduleCodes: byPlan.get(p.code) ?? [],
  }))

  const addons = (addonsRes.data ?? []).map((a) => ({
    code: a.code,
    name: a.name,
    description: a.description,
    monthly_price: Number(a.monthly_price),
  }))

  const t = tenantRes.data
  const requestedPlan = typeof sp.plan === 'string' ? sp.plan : ''
  const validPlan = plans.some((p) => p.code === requestedPlan)
  const initialPlan = validPlan ? requestedPlan : (t?.plan_code ?? 'profesyonel')
  // Ayarlar → Modüller'deki "Ekle" düğmesi eklentiyi önceden seçili getirir.
  const requestedAddon = typeof sp.eklenti === 'string' ? sp.eklenti : ''
  const initialAddons = addons.some((a) => a.code === requestedAddon) ? [requestedAddon] : []

  const billingPrefill = {
    type: t?.tax_number ? 'corporate' : 'individual',
    name: t?.legal_name || t?.name || '',
    email: t?.email ?? '',
    phone: t?.phone ?? '',
    tax_office: t?.tax_office ?? '',
    tax_number: t?.tax_number ?? '',
    address: t?.address ?? '',
    city: t?.city ?? '',
    district: t?.district ?? '',
  }

  return (
    <div className="mx-auto w-full max-w-5xl">
      <CheckoutWizard
        tenantSlug={slug}
        currency={context.tenant.currency}
        plans={plans}
        addons={addons}
        initialPlan={initialPlan}
        initialAddons={initialAddons}
        currentPlan={t?.plan_code ?? null}
        currentStatus={t?.status ?? 'trial'}
        billingPrefill={billingPrefill}
      />
    </div>
  )
}
