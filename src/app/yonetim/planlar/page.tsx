import { createClient } from '@/lib/supabase/server'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { PlanForm } from './plan-form'
import { EklentiFiyatForm } from './eklenti-fiyat-form'

export const metadata = { title: 'Planlar ve Fiyatlar' }

export default async function PlanlarPage() {
  const supabase = await createClient()
  const [plansRes, addonsRes] = await Promise.all([
    supabase
      .from('plans')
      .select('code, name, description, monthly_price, yearly_price, max_students, max_branches, max_staff, sort_order')
      .order('sort_order'),
    supabase
      .from('modules')
      .select('code, name, monthly_price, sort_order')
      .eq('is_addon', true)
      .eq('is_active', true)
      .order('sort_order'),
  ])

  const plans = plansRes.data ?? []
  const addons = addonsRes.data ?? []

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Planlar ve Fiyatlar</h1>
        <p className="text-sm text-muted-foreground">
          Plan ücretlerini, limitlerini ve eklenti fiyatlarını buradan güncelleyin. Boş limit = sınırsız.
        </p>
      </div>

      <section className="grid gap-4 lg:grid-cols-3">
        {plans.map((p) => (
          <PlanForm
            key={p.code}
            plan={{
              code: p.code,
              name: p.name,
              description: p.description,
              monthly_price: Number(p.monthly_price),
              yearly_price: p.yearly_price != null ? Number(p.yearly_price) : null,
              max_students: p.max_students,
              max_branches: p.max_branches,
              max_staff: p.max_staff,
            }}
          />
        ))}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-medium text-muted-foreground">Eklenti fiyatları (aylık)</h2>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Modül eklentileri</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col divide-y">
            {addons.map((a) => (
              <EklentiFiyatForm
                key={a.code}
                code={a.code}
                name={a.name}
                monthly={Number(a.monthly_price)}
              />
            ))}
          </CardContent>
        </Card>
      </section>
    </div>
  )
}
