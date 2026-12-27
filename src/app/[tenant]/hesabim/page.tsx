import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { requireTenantContext } from '@/lib/auth/tenant-context'
import { createClient } from '@/lib/supabase/server'
import { HesapSilme, ProfilFormu, SifreFormu } from './hesap-formlari'

export const metadata: Metadata = { title: 'Hesabım' }

export default async function HesabimPage({ params }: PageProps<'/[tenant]/hesabim'>) {
  const { tenant: slug } = await params
  await requireTenantContext(slug)

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/giris')

  const [profilRes, onizlemeRes, adminRes] = await Promise.all([
    supabase.from('profiles').select('first_name, last_name, phone, email').eq('id', user.id).single(),
    supabase.rpc('account_deletion_preview'),
    supabase.rpc('am_i_platform_admin'),
  ])
  const profil = profilRes.data

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <div>
        <h1 className="text-2xl font-semibold">Hesabım</h1>
        <p className="text-sm text-muted-foreground">Kişisel bilgileriniz, şifreniz ve hesabınız</p>
      </div>

      <ProfilFormu
        tenantSlug={slug}
        email={user.email ?? profil?.email ?? ''}
        ilk={{ firstName: profil?.first_name ?? '', lastName: profil?.last_name ?? '', phone: profil?.phone ?? '' }}
      />
      <SifreFormu tenantSlug={slug} />
      <HesapSilme
        tenantSlug={slug}
        email={user.email ?? ''}
        platformYoneticisi={adminRes.data === true}
        onizlemeHatasi={Boolean(onizlemeRes.error)}
        kurumlar={(onizlemeRes.data ?? []).map((k) => ({
          id: k.tenant_id,
          ad: k.tenant_name,
          ogrenci: Number(k.student_count),
          uye: Number(k.member_count),
        }))}
      />
    </div>
  )
}
