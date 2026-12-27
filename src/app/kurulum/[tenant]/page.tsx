import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { hasFeature } from '@/lib/modules/features'
import { hasPermission, isModuleEnabled, requireTenantContext } from '@/lib/auth/tenant-context'
import { adimlar, baslangicCevaplari, sihirbazFor, type Cevaplar } from '@/lib/onboarding'
import { moduleSetting } from '@/lib/modules/settings'
import { createClient } from '@/lib/supabase/server'
import { Sihirbaz } from './sihirbaz'
import type { SihirbazVerisi } from './ortak'

export const metadata: Metadata = { title: 'Kurulum' }

type Durum = { step?: string; answers?: Cevaplar; completed_at?: string }

export default async function KurulumPage({ params, searchParams }: PageProps<'/kurulum/[tenant]'>) {
  const { tenant: slug } = await params
  const { adim } = await searchParams
  const context = await requireTenantContext(slug)
  if (!hasPermission(context, 'core.module.manage')) redirect(`/${slug}`)

  const supabase = await createClient()
  const tid = context.tenant.id
  const [tenantRes, branslarRes, dersliklerRes, ogretmenlerRes, paketlerRes, programlarRes] = await Promise.all([
    supabase.from('tenants').select('onboarding').eq('id', tid).single(),
    supabase.from('subjects').select('id, name').eq('tenant_id', tid).eq('is_active', true).order('sort_order').order('name'),
    supabase.from('classrooms').select('id, name, capacity').eq('tenant_id', tid).eq('is_active', true).order('name'),
    supabase
      .from('staff')
      .select('id, first_name, last_name, phone, off_days, payroll_rates(amount, rate_type)')
      .eq('tenant_id', tid)
      .eq('staff_type', 'teacher')
      .is('deleted_at', null)
      .order('created_at'),
    isModuleEnabled(context, 'lesson_packages')
      ? supabase.from('package_templates').select('id, name, lesson_count, session_minutes, price').eq('tenant_id', tid).eq('is_active', true).order('lesson_count')
      : Promise.resolve({ data: [] as { id: string; name: string; lesson_count: number; session_minutes: number | null; price: number | null }[] }),
    supabase.from('courses').select('id, name, session_minutes, default_fee, subject_id').eq('tenant_id', tid).eq('is_active', true).order('name'),
  ])

  const durum = (tenantRes.data?.onboarding ?? {}) as Durum
  const tumAdimlar = adimlar(context)
  const gecerli = (id: string | undefined) => (id && tumAdimlar.some((a) => a.id === id) ? id : undefined)
  const istenen = typeof adim === 'string' ? adim : undefined
  // Cevaplar modülleri değiştirince bir veri adımı kalkmış olabilir: istenen adım
  // yoksa ihtiyaç sorularına geri dönmek yerine ilk veri adımına geç.
  const ilkVeri = tumAdimlar.find((a) => a.tur !== 'ihtiyac')!.id
  const aktifAdim = istenen
    ? (gecerli(istenen) ?? ilkVeri)
    : (gecerli(durum.step) ?? tumAdimlar[0].id)

  const sihirbaz = sihirbazFor(context.tenant.tenant_type)

  /**
   * Öğretmen eklerken seçilebilecek ödeme türleri: sihirbazda seçilenler; soru
   * yoksa (başka sektör) aylık maaş özelliği açıksa ikisi, değilse ders başı.
   * İlk sıradaki öntanımlıdır.
   */
  function odemeTurleri(): string[] {
    if (!isModuleEnabled(context, 'payroll')) return []
    const coklu = hasFeature(context, 'payroll.rate_types')
    const secilen = durum.answers?.odeme_yontemleri
    const gecerli = ['per_session', 'monthly']
    const kayitli = Array.isArray(secilen) ? secilen.filter((x) => gecerli.includes(x)) : []
    const liste = kayitli.length ? kayitli : coklu ? gecerli : ['per_session']
    return coklu ? liste : ['per_session']
  }
  const cevaplar = baslangicCevaplari(context.tenant.tenant_type, durum.answers ?? {})
  const dersBasi = hasFeature(context, 'lesson_packages.pay_per_lesson')
  // "Ders ücretini nasıl alıyorsunuz?" sorusu olan sektörde paket seçilmediyse
  // (yalnız ders başı) paket formu gösterilmez; soru yoksa paketler açıkken gösterilir.
  const ucretModeli = cevaplar.ucret_modeli
  const paketSatisi = !Array.isArray(ucretModeli) || ucretModeli.includes('paket') || !dersBasi
  const veri: SihirbazVerisi = {
    slug,
    kurumAdi: context.tenant.name,
    tamamlandi: Boolean(durum.completed_at),
    terimler: {
      brans: context.terminology.subject ?? 'Branş',
      derslik: context.terminology.classroom ?? 'Derslik',
      program: context.terminology.course ?? 'Program',
    },
    cevaplar,
    oneriler: sihirbaz.oneriler,
    ozellikler: {
      paketler: isModuleEnabled(context, 'lesson_packages') && paketSatisi,
      dersBasi,
      paketSuresi: hasFeature(context, 'lesson_packages.expiry'),
      programUcreti: hasFeature(context, 'academics.course_fee'),
      odemeTurleri: odemeTurleri(),
      branslar: hasFeature(context, 'academics.subjects'),
    },
    branslar: branslarRes.data ?? [],
    derslikler: dersliklerRes.data ?? [],
    ogretmenler: (ogretmenlerRes.data ?? []).map((o) => ({
      id: o.id,
      ad: `${o.first_name} ${o.last_name}`,
      telefon: o.phone,
      izinGunleri: o.off_days ?? [],
      ucret: (o.payroll_rates as { amount: number }[] | null)?.[0]?.amount ?? null,
      ucretTuru: (o.payroll_rates as { rate_type: string }[] | null)?.[0]?.rate_type ?? null,
    })),
    paketler: (paketlerRes.data ?? []).map((p) => ({
      id: p.id,
      name: p.name,
      lessonCount: p.lesson_count,
      sessionMinutes: p.session_minutes,
      price: p.price != null ? Number(p.price) : null,
    })),
    programlar: (programlarRes.data ?? []).map((p) => ({
      id: p.id,
      name: p.name,
      sessionMinutes: p.session_minutes,
      fee: p.default_fee != null ? Number(p.default_fee) : null,
    })),
    standartUcret: dersBasi ? Number(moduleSetting<number>(context, 'lesson_packages', 'default_lesson_fee')) || null : null,
    moduller: context.modules.map((m) => m.name),
  }

  return <Sihirbaz adimlar={tumAdimlar} aktifAdim={aktifAdim} veri={veri} tenantType={context.tenant.tenant_type} />
}
