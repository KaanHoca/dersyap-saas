import Link from 'next/link'
import { ChevronRight } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { createClient } from '@/lib/supabase/server'
import { cn } from '@/lib/utils'

export const metadata = { title: 'Sektörler' }

export default async function SektorlerPage() {
  const supabase = await createClient()
  const [typesRes, modulesRes] = await Promise.all([
    supabase
      .from('tenant_types')
      .select('code, name, description, is_active, default_modules, default_features, default_settings, terminology')
      .order('sort_order'),
    supabase.from('modules').select('code, name, is_core'),
  ])
  const modules = modulesRes.data ?? []
  const moduleName = new Map(modules.map((m) => [m.code, m.name]))
  const core = new Set(modules.filter((m) => m.is_core).map((m) => m.code))

  const sayi = (o: unknown) =>
    Object.values((o ?? {}) as Record<string, Record<string, unknown>>).reduce(
      (n, v) => n + Object.keys(v ?? {}).length,
      0,
    )

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Sektör şablonları</h1>
        <p className="text-sm text-muted-foreground">
          Kurum açılırken seçilen sektör; hazır gelecek modülleri, özellik ve ayar varsayılanlarını ve arayüz
          terimlerini belirler. Değişiklikler yalnız bundan sonra açılan kurumlara uygulanır; mevcut kurumlar
          etkilenmez.
        </p>
      </div>

      <div className="overflow-hidden rounded-lg bg-background shadow-xs">
        {(typesRes.data ?? []).map((t) => {
          const ekModuller = t.default_modules.filter((c) => !core.has(c))
          const terimSayisi = Object.keys((t.terminology ?? {}) as Record<string, unknown>).length
          return (
            <Link
              key={t.code}
              href={`/yonetim/sektorler/${t.code}`}
              className={cn(
                'flex items-center gap-4 border-b p-3 text-sm transition-colors last:border-0 hover:bg-muted/40',
                !t.is_active && 'opacity-60',
              )}
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-medium">{t.name}</span>
                  <code className="text-[0.7rem] text-muted-foreground">{t.code}</code>
                  {!t.is_active && (
                    <Badge variant="outline" className="border-rose-500/20 bg-rose-500/10 text-[0.65rem] text-rose-600 dark:text-rose-400">
                      Kayıtta gizli
                    </Badge>
                  )}
                </div>
                <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                  {ekModuller.length
                    ? ekModuller.map((c) => moduleName.get(c) ?? c).join(', ')
                    : 'Yalnız çekirdek modüller'}
                </p>
              </div>
              <div className="hidden w-44 text-xs text-muted-foreground tabular-nums md:block">
                {ekModuller.length} modül · {sayi(t.default_features)} özellik · {sayi(t.default_settings)} ayar
                <br />
                {terimSayisi} özel terim
              </div>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
            </Link>
          )
        })}
      </div>
    </div>
  )
}
