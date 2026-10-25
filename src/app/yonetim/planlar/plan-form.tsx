'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { planGuncelle } from '../actions'

type Plan = {
  code: string
  name: string
  description: string | null
  monthly_price: number
  yearly_price: number | null
  max_students: number | null
  max_branches: number | null
  max_staff: number | null
}

/** Boş string → null (sınırsız); sayı → parseInt. */
function toIntOrNull(v: string): number | null {
  const t = v.trim()
  if (t === '') return null
  const n = Number(t)
  return Number.isFinite(n) ? Math.trunc(n) : null
}

function Alan({
  label,
  ...props
}: { label: string } & React.ComponentProps<typeof Input>) {
  return (
    <label className="flex flex-col gap-1 text-xs">
      <span className="text-muted-foreground">{label}</span>
      <Input {...props} />
    </label>
  )
}

export function PlanForm({ plan }: { plan: Plan }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [f, setF] = useState({
    monthly: String(plan.monthly_price),
    yearly: plan.yearly_price != null ? String(plan.yearly_price) : '',
    students: plan.max_students != null ? String(plan.max_students) : '',
    branches: plan.max_branches != null ? String(plan.max_branches) : '',
    staff: plan.max_staff != null ? String(plan.max_staff) : '',
  })

  function kaydet() {
    startTransition(async () => {
      const r = await planGuncelle(
        plan.code,
        Number(f.monthly) || 0,
        Number(f.yearly) || 0,
        toIntOrNull(f.students),
        toIntOrNull(f.branches),
        toIntOrNull(f.staff),
      )
      if (r.error) toast.error(r.error)
      else {
        toast.success(`"${plan.name}" planı güncellendi.`)
        router.refresh()
      }
    })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{plan.name}</CardTitle>
        {plan.description && (
          <p className="text-xs text-muted-foreground">{plan.description}</p>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3">
          <Alan
            label="Aylık ücret (₺)"
            type="number"
            inputMode="decimal"
            value={f.monthly}
            onChange={(e) => setF({ ...f, monthly: e.target.value })}
          />
          <Alan
            label="Yıllık ücret (₺)"
            type="number"
            inputMode="decimal"
            value={f.yearly}
            onChange={(e) => setF({ ...f, yearly: e.target.value })}
          />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Alan
            label="Öğrenci"
            type="number"
            placeholder="∞"
            value={f.students}
            onChange={(e) => setF({ ...f, students: e.target.value })}
          />
          <Alan
            label="Şube"
            type="number"
            placeholder="∞"
            value={f.branches}
            onChange={(e) => setF({ ...f, branches: e.target.value })}
          />
          <Alan
            label="Personel"
            type="number"
            placeholder="∞"
            value={f.staff}
            onChange={(e) => setF({ ...f, staff: e.target.value })}
          />
        </div>
        <Button size="sm" onClick={kaydet} disabled={isPending} className="self-end">
          Kaydet
        </Button>
      </CardContent>
    </Card>
  )
}
