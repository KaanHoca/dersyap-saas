/** Finans modülü sabitleri ve yardımcıları. */

export const PAYMENT_METHODS = [
  { value: 'cash', label: 'Nakit' },
  { value: 'card', label: 'Kredi/Banka kartı' },
  { value: 'transfer', label: 'Havale/EFT' },
  { value: 'other', label: 'Diğer' },
] as const

export function paymentMethodLabel(v: string): string {
  return PAYMENT_METHODS.find((m) => m.value === v)?.label ?? v
}

export const EXPENSE_CATEGORIES = [
  { value: 'rent', label: 'Kira' },
  { value: 'salary', label: 'Maaş' },
  { value: 'utilities', label: 'Fatura' },
  { value: 'supplies', label: 'Malzeme' },
  { value: 'marketing', label: 'Pazarlama' },
  { value: 'tax', label: 'Vergi' },
  { value: 'other', label: 'Diğer' },
] as const

export const CONTRACT_STATUS: Record<string, { label: string; className: string }> = {
  active: { label: 'Aktif', className: 'bg-primary/15 text-primary-accent border-primary/20' },
  completed: { label: 'Tamamlandı', className: 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-200 dark:border-emerald-900' },
  cancelled: { label: 'İptal', className: 'bg-muted text-muted-foreground border-border' },
}

export function contractStatusMeta(s: string) {
  return CONTRACT_STATUS[s] ?? { label: s, className: 'bg-muted text-muted-foreground border-border' }
}

export type InstallmentState = 'paid' | 'partial' | 'overdue' | 'upcoming'

/** Bir taksitin durumunu vade ve ödenen tutara göre belirler. */
export function installmentState(
  amount: number,
  paid: number,
  dueDate: string,
  todayKey: string,
): InstallmentState {
  if (paid >= amount) return 'paid'
  if (dueDate < todayKey) return 'overdue'
  if (paid > 0) return 'partial'
  return 'upcoming'
}

export const INSTALLMENT_STATE_META: Record<InstallmentState, { label: string; className: string }> = {
  paid: { label: 'Ödendi', className: 'text-emerald-700 dark:text-emerald-300' },
  partial: { label: 'Kısmi', className: 'text-amber-700 dark:text-amber-300' },
  overdue: { label: 'Gecikmiş', className: 'text-rose-700 dark:text-rose-300' },
  upcoming: { label: 'Bekliyor', className: 'text-muted-foreground' },
}
