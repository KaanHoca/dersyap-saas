import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'

import { ButtonLink } from '@/components/ui/button-link'
import {
  hasPermission,
  requireTenantContext,
  term,
} from '@/lib/auth/tenant-context'
import { createClient } from '@/lib/supabase/server'
import { ogrenciGuncelle } from '../../actions'
import { OgrenciFormu } from '../../ogrenci-formu'
import { ozelAlanlariGetir } from '../../ozel-alanlar'
import { kimlikNoZorunlu, ogrenciFormOzellikleri } from '../../ozellikler'

export const metadata: Metadata = { title: 'Öğrenci Düzenle' }

export default async function OgrenciDuzenlePage({
  params,
}: PageProps<'/[tenant]/ogrenciler/[ogrenciId]/duzenle'>) {
  const { tenant: slug, ogrenciId } = await params
  const context = await requireTenantContext(slug)

  if (!hasPermission(context, 'students.student.update')) {
    notFound()
  }

  const supabase = await createClient()

  const [{ data: student }, { data: branches }] = await Promise.all([
    supabase
      .from('students')
      .select('*')
      .eq('id', ogrenciId)
      .eq('tenant_id', context.tenant.id)
      .is('deleted_at', null)
      .single(),
    supabase
      .from('branches')
      .select('id, name')
      .eq('tenant_id', context.tenant.id)
      .is('deleted_at', null)
      .eq('is_active', true)
      .order('name'),
  ])

  if (!student) {
    notFound()
  }

  const studentTerm = term(context, 'student', 'Öğrenci')
  // Hem slug hem öğrenci kimliğini action'a bağlıyoruz.
  const action = ogrenciGuncelle.bind(null, slug, ogrenciId)

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <div className="flex items-center gap-3">
        <ButtonLink
          href={`/${slug}/ogrenciler/${ogrenciId}`}
          variant="ghost"
          size="icon-sm"
          aria-label="Geri"
        >
          <ArrowLeft className="size-4" />
        </ButtonLink>
        <div>
          <h1 className="text-2xl font-semibold">{studentTerm} düzenle</h1>
          <p className="text-sm text-muted-foreground">{student.full_name}</p>
        </div>
      </div>

      <OgrenciFormu
        action={action}
        branches={branches ?? []}
        cancelHref={`/${slug}/ogrenciler/${ogrenciId}`}
        submitLabel="Değişiklikleri Kaydet"
        studentTerm={studentTerm}
        defaults={student}
        ozellikler={ogrenciFormOzellikleri(context)}
        nationalIdRequired={kimlikNoZorunlu(context)}
        ozelAlanlar={await ozelAlanlariGetir(supabase, context.tenant.id)}
      />
    </div>
  )
}
