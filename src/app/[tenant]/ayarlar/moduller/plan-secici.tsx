'use client'

import { Check } from 'lucide-react'

import { ButtonLink } from '@/components/ui/button-link'
import { formatCurrency } from '@/lib/format'
import { cn } from '@/lib/utils'

export type PlanKarti = {
  code: string
  name: string
  description: string | null
  monthly_price: number
  yearly_price: number | null
  max_students: number | null
  max_branches: number | null
  max_staff: number | null
  moduleNames: string[]
}

/**
 * Plan seçim kartları. Mevcut plan işaretlenir; diğer planlara geçiş satın alma
 * akışına (/satin-al) yönlendirir — plan/dönem/eklenti seçimi, fatura ve onay
 * orada yapılır.
 */
export function PlanSecici({
  plans,
  currentPlanCode,
  tenantSlug,
}: {
  plans: PlanKarti[]
  currentPlanCode: string
  tenantSlug: string
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {plans.map((p) => {
        const aktif = p.code === currentPlanCode
        return (
          <div
            key={p.code}
            className={cn(
              'flex flex-col gap-3 rounded-xl p-4 transition-colors shadow-xs',
              aktif ? 'border-primary/40 bg-primary/5 ring-1 ring-primary/20' : 'bg-card',
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-semibold">{p.name}</div>
                <div className="mt-0.5 flex items-baseline gap-1">
                  <span className="text-lg font-semibold tabular-nums">
                    {formatCurrency(p.monthly_price, 'TRY')}
                  </span>
                  <span className="text-xs text-muted-foreground">/ ay</span>
                </div>
              </div>
              {aktif && (
                <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-[0.65rem] font-medium text-primary-accent">
                  <Check className="size-3" />
                  Mevcut
                </span>
              )}
            </div>

            {p.description && <p className="text-xs text-muted-foreground">{p.description}</p>}

            <ul className="flex flex-col gap-1 text-xs text-muted-foreground">
              <li>{p.max_students ? `${p.max_students} öğrenci` : 'Sınırsız öğrenci'}</li>
              <li>{p.max_branches ? `${p.max_branches} şube` : 'Sınırsız şube'}</li>
              <li>{p.max_staff ? `${p.max_staff} personel` : 'Sınırsız personel'}</li>
              <li className="pt-0.5 text-foreground/70">{p.moduleNames.length} modül dahil</li>
            </ul>

            {aktif ? (
              <ButtonLink href={`/${tenantSlug}/satin-al?plan=${p.code}`} variant="outline" size="sm" className="mt-auto">
                Planı düzenle
              </ButtonLink>
            ) : (
              <ButtonLink href={`/${tenantSlug}/satin-al?plan=${p.code}`} size="sm" className="mt-auto">
                Bu plana geç
              </ButtonLink>
            )}
          </div>
        )
      })}
    </div>
  )
}
