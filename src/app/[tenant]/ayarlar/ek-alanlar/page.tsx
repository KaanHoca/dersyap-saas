import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ListPlus } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { hasPermission, requireModuleContext, term } from '@/lib/auth/tenant-context'
import { createClient } from '@/lib/supabase/server'
import { ALAN_TIPLERI, secenekleriOku } from '../../ogrenciler/ozel-alanlar'
import { AyarlarNav } from '../ayarlar-nav'
import { AlanDurumButonu } from './alan-aksiyonlar'
import { AlanDialog, type EkAlan } from './alan-dialog'

export const metadata: Metadata = { title: 'Ek Alanlar' }

export default async function EkAlanlarPage({ params }: PageProps<'/[tenant]/ayarlar/ek-alanlar'>) {
  const { tenant: slug } = await params
  const context = await requireModuleContext(slug, 'students')

  if (!hasPermission(context, 'core.tenant.update')) notFound()

  const supabase = await createClient()
  const { data } = await supabase
    .from('custom_field_definitions')
    .select('id, field_key, label, field_type, options, help_text, is_required, sort_order, is_active')
    .eq('tenant_id', context.tenant.id)
    .eq('entity_type', 'student')
    .order('sort_order')
    .order('label')

  const alanlar: EkAlan[] = (data ?? []).map((r) => ({ ...r, options: secenekleriOku(r.options) }))
  const siradaki = alanlar.reduce((m, a) => Math.max(m, a.sort_order), 0) + 10
  const studentTerm = term(context, 'student', 'Öğrenci').toLocaleLowerCase('tr-TR')
  const tipEtiketi = Object.fromEntries(ALAN_TIPLERI.map((t) => [t.value, t.label]))

  const navItems = [
    { href: `/${slug}/ayarlar`, label: 'Kurum bilgileri' },
    ...(hasPermission(context, 'core.module.manage') ? [{ href: `/${slug}/ayarlar/moduller`, label: 'Plan ve Modüller' }] : []),
  ]

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Ayarlar</h1>
          <p className="text-sm text-muted-foreground">
            {studentTerm.charAt(0).toLocaleUpperCase('tr-TR') + studentTerm.slice(1)} formuna kendi alanlarınızı ekleyin
          </p>
        </div>
        <AlanDialog tenantSlug={slug} siradaki={siradaki} />
      </div>

      <AyarlarNav items={navItems} />

      {alanlar.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed p-10 text-center">
          <ListPlus className="size-8 text-muted-foreground" />
          <p className="text-sm font-medium">Henüz ek alan yok</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            Kan grubu, kıyafet bedeni, acil durum notu gibi kurumunuza özgü bilgiler için alan tanımlayın;
            {' '}{studentTerm} formunda ve detay sayfasında görünür.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {alanlar.map((a) => (
            <Card key={a.id} className={a.is_active ? undefined : 'opacity-60'}>
              <CardContent className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium">{a.label}</span>
                    <Badge variant="outline" className="text-[0.65rem]">{tipEtiketi[a.field_type] ?? a.field_type}</Badge>
                    {a.is_required && <Badge variant="outline" className="text-[0.65rem]">Zorunlu</Badge>}
                    {!a.is_active && <Badge variant="outline" className="text-[0.65rem]">Pasif</Badge>}
                  </div>
                  <div className="mt-0.5 truncate text-xs text-muted-foreground">
                    <span className="font-mono">{a.field_key}</span>
                    {a.options.length > 0 && ` · ${a.options.join(', ')}`}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <AlanDialog tenantSlug={slug} alan={a} trigger="icon" />
                  <AlanDurumButonu tenantSlug={slug} alanId={a.id} etkin={a.is_active} />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
