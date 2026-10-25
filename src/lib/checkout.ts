/** Satın alma (checkout) fiyat yardımcıları. KDV Türkiye standardı %20. */
export const KDV_RATE = 0.20

export const BILLING_CYCLES = [
  { value: 'monthly', label: 'Aylık', suffix: '/ ay' },
  { value: 'yearly', label: 'Yıllık', suffix: '/ yıl', badge: '2 ay bedava' },
] as const

export type BillingCycle = 'monthly' | 'yearly'

/** Plan fiyatı seçilen döneme göre (yıllık yoksa aylık × 10 varsayılır). */
export function cyclePlanPrice(
  plan: { monthly_price: number; yearly_price: number | null },
  cycle: BillingCycle,
): number {
  return cycle === 'yearly'
    ? (plan.yearly_price ?? plan.monthly_price * 10)
    : plan.monthly_price
}

/** Eklenti fiyatı seçilen döneme göre (yıllık = aylık × 10). */
export function cycleAddonPrice(monthly: number, cycle: BillingCycle): number {
  return cycle === 'yearly' ? monthly * 10 : monthly
}

/** Ara toplamdan KDV'li dökümü üretir. */
export function withKdv(subtotal: number): { subtotal: number; tax: number; total: number } {
  const tax = Math.round(subtotal * KDV_RATE * 100) / 100
  return { subtotal, tax, total: Math.round((subtotal + tax) * 100) / 100 }
}

export function cycleSuffix(cycle: BillingCycle): string {
  return cycle === 'yearly' ? '/ yıl' : '/ ay'
}
