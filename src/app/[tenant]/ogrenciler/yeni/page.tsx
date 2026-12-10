import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'

import { ButtonLink } from '@/components/ui/button-link'
import {
  hasPermission,
  isModuleEnabled,
  requireTenantContext,
  term,
} from '@/lib/auth/tenant-context'
import { createClient } from '@/lib/supabase/server'
import { ogrenciEkle } from '../actions'
import { OgrenciFormu } from '../ogrenci-formu'
import { hasFeature } from '@/lib/modules/features'
import { moduleSetting } from '@/lib/modules/settings'
import { ozelAlanlariGetir } from '../ozel-alanlar'
import { kimlikNoZorunlu, ogrenciFormOzellikleri } from '../ozellikler'

export const metadata: Metadata = { title: 'Yeni Öğrenci' }

export default async function YeniOgrenciPage({
  params,
  searchParams,
}: PageProps<'/[tenant]/ogrenciler/yeni'>) {
  const { tenant: slug } = await params
  const { ogretmen } = await searchParams
  const context = await requireTenantContext(slug)

  if (!hasPermission(context, 'students.student.create')) {
    notFound()
  }

  const supabase = await createClient()
  const { data: branches } = await supabase
    .from('branches')
    .select('id, name')
    .eq('tenant_id', context.tenant.id)
    .is('deleted_at', null)
    .eq('is_active', true)
    .order('name')

  const studentTerm = term(context, 'student', 'Öğrenci')

  // Kayıttan sonra haftalık çizelgede boş saate yerleştirme (bireysel ders).
  const yerlestirilebilir =
    isModuleEnabled(context, 'scheduling') &&
    isModuleEnabled(context, 'academics') &&
    hasFeature(context, 'academics.private_lessons') &&
    hasPermission(context, 'scheduling.session.manage') &&
    hasPermission(context, 'academics.enrollment.manage')

  // tenantSlug'ı action'a bağlıyoruz; forma yalnızca (state, formData) kalır.
  const action = ogrenciEkle.bind(null, slug)

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <div className="flex items-center gap-3">
        <ButtonLink
          href={`/${slug}/ogrenciler`}
          variant="ghost"
          size="icon-sm"
          aria-label="Geri"
        >
          <ArrowLeft className="size-4" />
        </ButtonLink>
        <div>
          <h1 className="text-2xl font-semibold">Yeni {studentTerm}</h1>
          <p className="text-sm text-muted-foreground">
            Zorunlu alanlar yıldız (*) ile işaretli.
          </p>
        </div>
      </div>

      <OgrenciFormu
        action={action}
        branches={branches ?? []}
        cancelHref={`/${slug}/ogrenciler`}
        submitLabel={`${studentTerm} Kaydet`}
        studentTerm={studentTerm}
        showGuardian={hasFeature(context, 'students.guardians')}
        ozellikler={ogrenciFormOzellikleri(context)}
        nationalIdRequired={kimlikNoZorunlu(context)}
        ozelAlanlar={await ozelAlanlariGetir(supabase, context.tenant.id)}
        newDefaultStatus={moduleSetting<string>(context, 'students', 'default_student_status')}
        ikinciDugme={yerlestirilebilir ? { etiket: 'Kaydet ve derse yerleştir', sonra: 'cizelge' } : undefined}
        gizliAlanlar={yerlestirilebilir && typeof ogretmen === 'string' ? { ogretmen } : undefined}
      />
    </div>
  )
}
