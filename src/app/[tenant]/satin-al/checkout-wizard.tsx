'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import {
  ArrowLeft, ArrowRight, Check, CreditCard, Loader2, Lock, ShieldCheck, Sparkles,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { formatCurrency } from '@/lib/format'
import { cn } from '@/lib/utils'
import {
  BILLING_CYCLES, cyclePlanPrice, cycleAddonPrice, cycleSuffix, withKdv,
  type BillingCycle,
} from '@/lib/checkout'
import { siparisTamamla, type CheckoutBilling } from './actions'

export type CheckoutPlan = {
  code: string
  name: string
  description: string | null
  monthly_price: number
  yearly_price: number | null
  max_students: number | null
  max_branches: number | null
  max_staff: number | null
  moduleCodes: string[]
}
type Addon = { code: string; name: string; description: string | null; monthly_price: number }

const STEPS = ['Plan', 'Fatura Bilgileri', 'Özet', 'Ödeme']

export function CheckoutWizard({
  tenantSlug, currency, plans, addons, initialPlan, initialAddons, currentPlan, currentStatus, billingPrefill,
}: {
  tenantSlug: string
  currency: string
  plans: CheckoutPlan[]
  addons: Addon[]
  initialPlan: string
  initialAddons: string[]
  currentPlan: string | null
  currentStatus: string
  billingPrefill: CheckoutBilling
}) {
  const router = useRouter()
  const [step, setStep] = useState(1)
  const [planCode, setPlanCode] = useState(initialPlan)
  const [cycle, setCycle] = useState<BillingCycle>('monthly')
  const [addonCodes, setAddonCodes] = useState<string[]>(initialAddons)
  const [billing, setBilling] = useState<CheckoutBilling>(billingPrefill)
  const [accepted, setAccepted] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')

  const plan = plans.find((p) => p.code === planCode) ?? plans[0]
  const includedSet = useMemo(() => new Set(plan?.moduleCodes ?? []), [plan])
  const availableAddons = useMemo(() => addons.filter((a) => !includedSet.has(a.code)), [addons, includedSet])
  const includedAddons = useMemo(() => addons.filter((a) => includedSet.has(a.code)), [addons, includedSet])
  const selectedAddons = availableAddons.filter((a) => addonCodes.includes(a.code))

  const planPrice = plan ? cyclePlanPrice(plan, cycle) : 0
  const addonsPrice = selectedAddons.reduce((s, a) => s + cycleAddonPrice(a.monthly_price, cycle), 0)
  const { subtotal, tax, total } = withKdv(planPrice + addonsPrice)

  function toggleAddon(code: string, on: boolean) {
    setAddonCodes((prev) => (on ? [...new Set([...prev, code])] : prev.filter((c) => c !== code)))
  }

  function next() {
    setError('')
    if (step === 2) {
      if (!billing.name.trim()) { setError('Fatura adı / ünvanı gerekli.'); return }
      if (!billing.email.trim()) { setError('Fatura e-postası gerekli.'); return }
      if (billing.type === 'corporate' && !billing.tax_number.trim()) { setError('Kurumsal fatura için vergi numarası gerekli.'); return }
    }
    if (step === 3 && !accepted) { setError('Devam etmek için sözleşmeyi onaylayın.'); return }
    setStep((s) => Math.min(4, s + 1))
  }
  function back() { setError(''); setStep((s) => Math.max(1, s - 1)) }

  function tamamla() {
    setError('')
    startTransition(async () => {
      const r = await siparisTamamla(tenantSlug, {
        planCode, cycle, addonCodes: selectedAddons.map((a) => a.code), billing,
      })
      if (r.error) { setError(r.error); toast.error(r.error) }
      else if (r.orderId) {
        toast.success('Siparişiniz tamamlandı.')
        router.push(`/${tenantSlug}/satin-al/tamamlandi/${r.orderId}`)
      }
    })
  }

  return (
    <div className="flex flex-col gap-6 py-2">
      <div>
        <h1 className="text-2xl font-semibold">Satın Al</h1>
        <p className="text-sm text-muted-foreground">Planınızı seçin, birkaç adımda aboneliğinizi başlatın.</p>
      </div>

      <StepBar step={step} />

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="min-w-0">
          {error && (
            <div className="mb-4 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
              {error}
            </div>
          )}

          {step === 1 && (
            <StepPlan
              plans={plans} planCode={planCode} setPlanCode={setPlanCode}
              cycle={cycle} setCycle={setCycle} currency={currency}
              currentPlan={currentPlan}
              availableAddons={availableAddons} includedAddons={includedAddons}
              addonCodes={addonCodes} toggleAddon={toggleAddon}
            />
          )}
          {step === 2 && <StepBilling billing={billing} setBilling={setBilling} />}
          {step === 3 && (
            <StepReview
              plan={plan} cycle={cycle} planPrice={planPrice} selectedAddons={selectedAddons}
              currency={currency} billing={billing} accepted={accepted} setAccepted={setAccepted}
              subtotal={subtotal} tax={tax} total={total}
            />
          )}
          {step === 4 && <StepPayment total={total} currency={currency} />}

          <div className="mt-6 flex items-center justify-between gap-3">
            {step > 1 ? (
              <Button variant="ghost" onClick={back} disabled={isPending}>
                <ArrowLeft className="size-4" />Geri
              </Button>
            ) : (
              <Button variant="ghost" onClick={() => router.push(`/${tenantSlug}/ayarlar/moduller`)}>
                <ArrowLeft className="size-4" />Vazgeç
              </Button>
            )}
            {step < 4 ? (
              <Button onClick={next}>Devam<ArrowRight className="size-4" /></Button>
            ) : (
              <Button onClick={tamamla} disabled={isPending} size="lg">
                {isPending ? <Loader2 className="size-4 animate-spin" /> : <Lock className="size-4" />}
                Siparişi Tamamla
              </Button>
            )}
          </div>
        </div>

        {/* Özet kenar çubuğu (adım 1-3) */}
        {step < 4 && (
          <OrderSummary
            plan={plan} cycle={cycle} planPrice={planPrice} selectedAddons={selectedAddons}
            currency={currency} subtotal={subtotal} tax={tax} total={total}
          />
        )}
      </div>
    </div>
  )
}

/* ---------------- Adım göstergesi ---------------- */
function StepBar({ step }: { step: number }) {
  return (
    <div className="flex items-center gap-2">
      {STEPS.map((label, i) => {
        const n = i + 1
        const done = n < step
        const active = n === step
        return (
          <div key={label} className="flex flex-1 items-center gap-2">
            <div className={cn('flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
              done ? 'bg-primary text-primary-foreground' : active ? 'bg-primary/15 text-primary-accent ring-2 ring-primary/30' : 'bg-muted text-muted-foreground')}>
              {done ? <Check className="size-4" /> : n}
            </div>
            <span className={cn('hidden text-sm sm:block', active ? 'font-medium' : 'text-muted-foreground')}>{label}</span>
            {n < STEPS.length && <div className={cn('h-px flex-1', done ? 'bg-primary/40' : 'bg-border')} />}
          </div>
        )
      })}
    </div>
  )
}

/* ---------------- Adım 1: Plan + dönem + eklenti ---------------- */
function StepPlan({
  plans, planCode, setPlanCode, cycle, setCycle, currency, currentPlan,
  availableAddons, includedAddons, addonCodes, toggleAddon,
}: {
  plans: CheckoutPlan[]; planCode: string; setPlanCode: (c: string) => void
  cycle: BillingCycle; setCycle: (c: BillingCycle) => void; currency: string; currentPlan: string | null
  availableAddons: Addon[]; includedAddons: Addon[]; addonCodes: string[]; toggleAddon: (c: string, on: boolean) => void
}) {
  return (
    <div className="flex flex-col gap-6">
      {/* Dönem */}
      <div className="inline-flex items-center gap-1 self-start rounded-lg border bg-muted/40 p-1">
        {BILLING_CYCLES.map((c) => (
          <button
            key={c.value}
            type="button"
            onClick={() => setCycle(c.value)}
            className={cn('flex items-center gap-2 rounded-md px-3 py-1.5 text-sm transition-colors',
              cycle === c.value ? 'bg-background font-medium shadow-sm' : 'text-muted-foreground hover:text-foreground')}
          >
            {c.label}
            {'badge' in c && c.badge && (
              <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[0.6rem] font-medium text-emerald-600 dark:text-emerald-400">{c.badge}</span>
            )}
          </button>
        ))}
      </div>

      {/* Planlar */}
      <div className="grid gap-3 sm:grid-cols-3">
        {plans.map((p) => {
          const active = p.code === planCode
          const price = cyclePlanPrice(p, cycle)
          return (
            <button
              key={p.code}
              type="button"
              onClick={() => setPlanCode(p.code)}
              className={cn('flex flex-col gap-2 rounded-xl border p-4 text-left transition-colors',
                active ? 'border-primary/50 bg-primary/5 ring-1 ring-primary/20' : 'hover:border-primary/30')}
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold">{p.name}</span>
                {active && <span className="flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground"><Check className="size-3" /></span>}
              </div>
              <div className="flex items-baseline gap-1">
                <span className="text-lg font-semibold tabular-nums">{formatCurrency(price, currency)}</span>
                <span className="text-xs text-muted-foreground">{cycleSuffix(cycle)}</span>
              </div>
              {p.description && <p className="text-xs text-muted-foreground">{p.description}</p>}
              <ul className="mt-1 flex flex-col gap-0.5 text-xs text-muted-foreground">
                <li>{p.max_students ? `${p.max_students} öğrenci` : 'Sınırsız öğrenci'}</li>
                <li>{p.moduleCodes.length} modül dahil</li>
              </ul>
              {currentPlan === p.code && <span className="text-[0.65rem] text-primary-accent">Mevcut planınız</span>}
            </button>
          )
        })}
      </div>

      {/* Eklentiler */}
      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-medium">Eklenti modüller</h3>
        {availableAddons.length === 0 ? (
          <p className="text-sm text-muted-foreground">Seçili planın kapsamı dışında eklenti yok.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {availableAddons.map((a) => {
              const on = addonCodes.includes(a.code)
              return (
                <label key={a.code} className={cn('flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition-colors',
                  on ? 'border-primary/40 bg-primary/5' : 'hover:bg-muted/40')}>
                  <Checkbox checked={on} onCheckedChange={(v) => toggleAddon(a.code, v === true)} />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium">{a.name}</div>
                    {a.description && <div className="truncate text-xs text-muted-foreground">{a.description}</div>}
                  </div>
                  <div className="text-sm tabular-nums text-muted-foreground">
                    {formatCurrency(cycleAddonPrice(a.monthly_price, cycle), currency)}
                    <span className="text-xs">{cycleSuffix(cycle)}</span>
                  </div>
                </label>
              )
            })}
          </div>
        )}
        {includedAddons.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-1.5">
            {includedAddons.map((a) => (
              <span key={a.code} className="inline-flex items-center gap-1 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2 py-0.5 text-[0.65rem] text-emerald-600 dark:text-emerald-400">
                <Check className="size-3" />{a.name} · Dahil
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

/* ---------------- Adım 2: Fatura bilgileri ---------------- */
function StepBilling({ billing, setBilling }: { billing: CheckoutBilling; setBilling: (b: CheckoutBilling) => void }) {
  const set = (k: keyof CheckoutBilling, v: string) => setBilling({ ...billing, [k]: v })
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">Fatura bilgileri</h2>
      <div className="inline-flex items-center gap-1 self-start rounded-lg border bg-muted/40 p-1">
        {[{ v: 'individual', l: 'Bireysel' }, { v: 'corporate', l: 'Kurumsal' }].map((o) => (
          <button key={o.v} type="button" onClick={() => set('type', o.v)}
            className={cn('rounded-md px-3 py-1.5 text-sm transition-colors',
              billing.type === o.v ? 'bg-background font-medium shadow-sm' : 'text-muted-foreground hover:text-foreground')}>
            {o.l}
          </button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2 sm:col-span-2">
          <Label htmlFor="b-name">{billing.type === 'corporate' ? 'Ünvan' : 'Ad Soyad'} *</Label>
          <Input id="b-name" value={billing.name} onChange={(e) => set('name', e.target.value)} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="b-email">E-posta *</Label>
          <Input id="b-email" type="email" value={billing.email} onChange={(e) => set('email', e.target.value)} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="b-phone">Telefon</Label>
          <Input id="b-phone" type="tel" value={billing.phone} onChange={(e) => set('phone', e.target.value)} />
        </div>
        {billing.type === 'corporate' && (
          <>
            <div className="grid gap-2">
              <Label htmlFor="b-taxoffice">Vergi dairesi</Label>
              <Input id="b-taxoffice" value={billing.tax_office} onChange={(e) => set('tax_office', e.target.value)} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="b-taxno">Vergi numarası *</Label>
              <Input id="b-taxno" value={billing.tax_number} onChange={(e) => set('tax_number', e.target.value)} />
            </div>
          </>
        )}
        <div className="grid gap-2 sm:col-span-2">
          <Label htmlFor="b-address">Adres</Label>
          <Input id="b-address" value={billing.address} onChange={(e) => set('address', e.target.value)} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="b-city">İl</Label>
          <Input id="b-city" value={billing.city} onChange={(e) => set('city', e.target.value)} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="b-district">İlçe</Label>
          <Input id="b-district" value={billing.district} onChange={(e) => set('district', e.target.value)} />
        </div>
      </div>
    </div>
  )
}

/* ---------------- Adım 3: Özet + onay ---------------- */
function StepReview({
  plan, cycle, planPrice, selectedAddons, currency, billing, accepted, setAccepted, subtotal, tax, total,
}: {
  plan?: CheckoutPlan; cycle: BillingCycle; planPrice: number; selectedAddons: Addon[]; currency: string
  billing: CheckoutBilling; accepted: boolean; setAccepted: (v: boolean) => void
  subtotal: number; tax: number; total: number
}) {
  return (
    <div className="flex flex-col gap-5">
      <h2 className="text-lg font-semibold">Sipariş özeti</h2>
      <div className="overflow-hidden rounded-lg border">
        <table className="w-full text-sm">
          <tbody className="divide-y">
            <tr>
              <td className="p-3">
                <div className="font-medium">{plan?.name} planı</div>
                <div className="text-xs text-muted-foreground">{cycle === 'yearly' ? 'Yıllık' : 'Aylık'} abonelik</div>
              </td>
              <td className="p-3 text-right tabular-nums">{formatCurrency(planPrice, currency)}</td>
            </tr>
            {selectedAddons.map((a) => (
              <tr key={a.code}>
                <td className="p-3"><div className="font-medium">{a.name}</div><div className="text-xs text-muted-foreground">Eklenti</div></td>
                <td className="p-3 text-right tabular-nums">{formatCurrency(cycleAddonPrice(a.monthly_price, cycle), currency)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t bg-muted/30">
            <tr><td className="p-3 text-muted-foreground">Ara toplam</td><td className="p-3 text-right tabular-nums">{formatCurrency(subtotal, currency)}</td></tr>
            <tr><td className="p-3 text-muted-foreground">KDV (%20)</td><td className="p-3 text-right tabular-nums">{formatCurrency(tax, currency)}</td></tr>
            <tr className="font-semibold"><td className="p-3">Toplam</td><td className="p-3 text-right tabular-nums">{formatCurrency(total, currency)}</td></tr>
          </tfoot>
        </table>
      </div>

      <div className="rounded-lg border p-4 text-sm">
        <div className="mb-1 font-medium">Fatura bilgisi</div>
        <div className="text-muted-foreground">
          {billing.name || '—'}{billing.type === 'corporate' && billing.tax_number ? ` · VN: ${billing.tax_number}` : ''}
          {billing.email ? ` · ${billing.email}` : ''}
          {[billing.address, billing.district, billing.city].filter(Boolean).length > 0 && (
            <div>{[billing.address, billing.district, billing.city].filter(Boolean).join(', ')}</div>
          )}
        </div>
      </div>

      <label className="flex cursor-pointer items-start gap-2.5 text-sm">
        <Checkbox checked={accepted} onCheckedChange={(v) => setAccepted(v === true)} className="mt-0.5" />
        <span className="text-muted-foreground">
          <span className="font-medium text-foreground">Mesafeli Satış Sözleşmesi</span> ve{' '}
          <span className="font-medium text-foreground">Ön Bilgilendirme Formu</span>&rsquo;nu okudum, onaylıyorum.
        </span>
      </label>
    </div>
  )
}

/* ---------------- Adım 4: Ödeme (taklit) ---------------- */
function StepPayment({ total, currency }: { total: number; currency: string }) {
  return (
    <div className="flex flex-col gap-5">
      <h2 className="text-lg font-semibold">Ödeme</h2>

      <div className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 px-4 py-3 text-sm text-amber-700 dark:text-amber-300">
        <ShieldCheck className="size-4 shrink-0" />
        Ödeme entegrasyonu yakında eklenecek. Şu an <strong>demo modu</strong>: &ldquo;Siparişi Tamamla&rdquo;ya bastığınızda tahsilat yapılmaz, aboneliğiniz doğrudan etkinleşir.
      </div>

      {/* Görsel kart (devre dışı — sadece akışı gösterir) */}
      <div className="rounded-xl border bg-muted/20 p-5 opacity-70">
        <div className="mb-4 flex items-center justify-between">
          <span className="text-sm font-medium">Kredi / banka kartı</span>
          <CreditCard className="size-5 text-muted-foreground" />
        </div>
        <div className="flex flex-col gap-3">
          <div className="grid gap-1.5">
            <Label className="text-xs text-muted-foreground">Kart numarası</Label>
            <Input value="•••• •••• •••• ••••" disabled readOnly />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5"><Label className="text-xs text-muted-foreground">Son kullanma</Label><Input value="AA / YY" disabled readOnly /></div>
            <div className="grid gap-1.5"><Label className="text-xs text-muted-foreground">CVV</Label><Input value="•••" disabled readOnly /></div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between rounded-lg border bg-card p-4">
        <span className="text-sm text-muted-foreground">Tahsil edilecek tutar</span>
        <span className="text-xl font-semibold tabular-nums">{formatCurrency(total, currency)}</span>
      </div>
    </div>
  )
}

/* ---------------- Özet kenar çubuğu ---------------- */
function OrderSummary({
  plan, cycle, planPrice, selectedAddons, currency, subtotal, tax, total,
}: {
  plan?: CheckoutPlan; cycle: BillingCycle; planPrice: number; selectedAddons: Addon[]
  currency: string; subtotal: number; tax: number; total: number
}) {
  return (
    <aside className="lg:sticky lg:top-6 h-fit rounded-xl border bg-card p-4">
      <div className="mb-3 flex items-center gap-2">
        <Sparkles className="size-4 text-primary-accent" />
        <span className="font-medium">Özet</span>
      </div>
      <div className="flex flex-col gap-2 text-sm">
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">{plan?.name} ({cycle === 'yearly' ? 'yıllık' : 'aylık'})</span>
          <span className="tabular-nums">{formatCurrency(planPrice, currency)}</span>
        </div>
        {selectedAddons.map((a) => (
          <div key={a.code} className="flex items-center justify-between">
            <span className="text-muted-foreground truncate pr-2">{a.name}</span>
            <span className="tabular-nums">{formatCurrency(cycleAddonPrice(a.monthly_price, cycle), currency)}</span>
          </div>
        ))}
        <div className="my-1 h-px bg-border" />
        <div className="flex items-center justify-between text-muted-foreground"><span>Ara toplam</span><span className="tabular-nums">{formatCurrency(subtotal, currency)}</span></div>
        <div className="flex items-center justify-between text-muted-foreground"><span>KDV (%20)</span><span className="tabular-nums">{formatCurrency(tax, currency)}</span></div>
        <div className="flex items-center justify-between text-base font-semibold"><span>Toplam</span><span className="tabular-nums">{formatCurrency(total, currency)}</span></div>
      </div>
    </aside>
  )
}
