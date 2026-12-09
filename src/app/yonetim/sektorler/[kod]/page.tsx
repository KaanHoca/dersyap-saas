import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'

import { createClient } from '@/lib/supabase/server'
import { KATEGORI_SIRASI } from '../../katalog'
import { SektorForm } from './sektor-form'

export const metadata = { title: 'Sektör şablonu' }

export default async function SektorDetayPage({ params }: PageProps<'/yonetim/sektorler/[kod]'>) {
  const { kod } = await params
  const supabase = await createClient()
  const [typeRes, modulesRes, featuresRes] = await Promise.all([
    supabase
      .from('tenant_types')
      .select('code, name, description, is_active, default_modules, default_features, default_settings, terminology')
      .eq('code', kod)
      .maybeSingle(),
    supabase
      .from('modules')
      .select('code, name, description, category, is_core, is_active, depends_on, sort_order')
      .order('sort_order'),
    supabase
      .from('module_features')
      .select('module_code, key, name, description, default_enabled, is_active')
      .order('sort_order'),
  ])

  const t = typeRes.data
  if (!t) notFound()

  const modules = [...(modulesRes.data ?? [])].sort(
    (a, b) =>
      (KATEGORI_SIRASI.indexOf(a.category) + 1 || 99) - (KATEGORI_SIRASI.indexOf(b.category) + 1 || 99) ||
      a.sort_order - b.sort_order,
  )

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <Link href="/yonetim/sektorler" className="flex w-fit items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-3.5" />Sektörler
        </Link>
        <h1 className="text-2xl font-semibold">{t.name}</h1>
        <p className="text-sm text-muted-foreground">
          <code>{t.code}</code> · Değişiklikler yalnız bundan sonra bu sektörle açılan kurumlara uygulanır.
        </p>
      </div>

      <SektorForm
        sektor={{
          code: t.code,
          name: t.name,
          description: t.description ?? '',
          is_active: t.is_active,
          default_modules: t.default_modules,
          default_features: (t.default_features ?? {}) as Record<string, Record<string, boolean>>,
          default_settings: (t.default_settings ?? {}) as Record<string, Record<string, unknown>>,
          terminology: (t.terminology ?? {}) as Record<string, string>,
        }}
        modules={modules.map((m) => ({
          code: m.code,
          name: m.name,
          description: m.description,
          category: m.category,
          is_core: m.is_core,
          is_active: m.is_active,
          depends_on: m.depends_on,
        }))}
        features={(featuresRes.data ?? []).map((f) => ({
          module: f.module_code,
          key: f.key,
          name: f.name,
          description: f.description,
          default_enabled: f.default_enabled,
          is_active: f.is_active,
        }))}
      />
    </div>
  )
}
