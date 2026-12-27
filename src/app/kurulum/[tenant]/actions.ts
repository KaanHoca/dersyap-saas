'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { hasPermission, isModuleEnabled, requireTenantContext } from '@/lib/auth/tenant-context'
import type { TenantContext } from '@/lib/auth/types'
import { normalizePhone } from '@/lib/format'
import { hasFeature } from '@/lib/modules/features'
import { moduleSetting, normalizeSettings, resolveModuleSettings } from '@/lib/modules/settings'
import { sihirbazFor, soruGorunur, type Cevaplar } from '@/lib/onboarding'
import { etkiyiUygula } from '@/lib/onboarding/uygula'
import { planLimitiAsildiMi } from '@/lib/plan-limits'
import { createClient } from '@/lib/supabase/server'

type Sonuc = { error?: string; success?: boolean }

const YETKI_YOK = 'Bu işlem için yetkiniz yok.'

/** Sihirbaz yalnız modül yönetme yetkisi olan kişiye (kurum sahibi/yöneticisi) açık. */
async function baglam(slug: string): Promise<TenantContext | null> {
  const context = await requireTenantContext(slug)
  return hasPermission(context, 'core.module.manage') ? context : null
}

function yenile(slug: string) {
  revalidatePath(`/kurulum/${slug}`)
  revalidatePath(`/${slug}`, 'layout')
}

function dbHatasi(code: string | undefined, varsayilan: string): string {
  if (code === '23505') return 'Bu ad zaten kayıtlı.'
  if (code === '42501' || code === 'PGRST301') return YETKI_YOK
  return varsayilan
}

// -----------------------------------------------------------------------------
// Adım ve ihtiyaçlar
// -----------------------------------------------------------------------------

export async function adimKaydet(slug: string, adim: string): Promise<Sonuc> {
  const context = await baglam(slug)
  if (!context) return { error: YETKI_YOK }
  const supabase = await createClient()
  const { error } = await supabase.rpc('save_onboarding', { p_tenant_id: context.tenant.id, p_step: adim })
  if (error) return { error: 'Adım kaydedilemedi.' }
  return { success: true }
}

/**
 * Bir ihtiyaç sayfasının cevaplarını kaydeder ve kuruma uygular. Yalnız o
 * sayfada görünen soruların cevapları dikkate alınır; tanımsız soru ve
 * seçenekler atılır.
 */
export async function ihtiyacKaydet(slug: string, sayfaId: string, cevaplar: Cevaplar, sonrakiAdim: string): Promise<Sonuc> {
  const context = await baglam(slug)
  if (!context) return { error: YETKI_YOK }
  const s = sihirbazFor(context.tenant.tenant_type)
  const sayfa = s.ihtiyaclar.find((p) => p.id === sayfaId)
  if (!sayfa) return { error: 'Geçersiz adım.' }

  const supabase = await createClient()
  const { data: kayit } = await supabase.from('tenants').select('onboarding').eq('id', context.tenant.id).single()
  const onceki = ((kayit?.onboarding as { answers?: Cevaplar } | null)?.answers ?? {}) as Cevaplar
  const tum: Cevaplar = { ...onceki, ...cevaplar }

  const temiz: Cevaplar = {}
  for (const soru of sayfa.sorular) {
    if (!soruGorunur(soru, tum)) continue
    const izinli = new Set(soru.secenekler.map((o) => o.value))
    const v = cevaplar[soru.id]
    if (soru.tur === 'tek') {
      if (typeof v !== 'string' || !izinli.has(v)) return { error: `“${soru.baslik}” için bir seçim yapın.` }
      temiz[soru.id] = v
    } else {
      const secilen = Array.isArray(v) ? v.filter((x) => izinli.has(x)) : []
      if (soru.enAzBir && secilen.length === 0) return { error: `“${soru.baslik}” için en az bir seçim yapın.` }
      temiz[soru.id] = secilen
    }
  }

  const { error } = await supabase.rpc('save_onboarding', {
    p_tenant_id: context.tenant.id,
    p_step: sonrakiAdim,
    p_answers: temiz,
  })
  if (error) return { error: 'Cevaplar kaydedilemedi.' }

  // Tüm cevaplarla etkiyi yeniden hesapla: sonraki sayfaların koşulları ve
  // önceki sayfalarla birlikte tutarlı sonuç verir.
  const r = await etkiyiUygula(context, s.etki({ ...onceki, ...temiz }))
  if (r.error) return r
  yenile(slug)
  return { success: true }
}

export async function kurulumuTamamla(slug: string): Promise<Sonuc> {
  const context = await baglam(slug)
  if (!context) return { error: YETKI_YOK }
  const supabase = await createClient()
  const { error } = await supabase.rpc('save_onboarding', {
    p_tenant_id: context.tenant.id,
    p_step: 'bitti',
    p_complete: true,
  })
  if (error) return { error: 'Kurulum tamamlanamadı.' }
  yenile(slug)
  return { success: true }
}

// -----------------------------------------------------------------------------
// İlk veriler
// -----------------------------------------------------------------------------

const ad = z.string().trim().min(2, 'Ad en az 2 karakter olmalı.').max(80)

export async function bransEkle(slug: string, adlar: string[]): Promise<Sonuc> {
  const context = await baglam(slug)
  if (!context) return { error: YETKI_YOK }
  if (!isModuleEnabled(context, 'academics') || !hasFeature(context, 'academics.subjects')) return { error: YETKI_YOK }
  const temiz = [...new Set(adlar.map((a) => a.trim()).filter(Boolean))]
  for (const a of temiz) {
    const p = ad.safeParse(a)
    if (!p.success) return { error: p.error.issues[0]?.message }
  }
  if (!temiz.length) return { success: true }

  const supabase = await createClient()
  // Aynı adı ikinci kez eklemeyi önle (pasifleştirilmişse yeniden aç).
  const { data: mevcut } = await supabase.from('subjects').select('id, name, is_active').eq('tenant_id', context.tenant.id)
  const adaGore = new Map((mevcut ?? []).map((m) => [m.name.toLocaleLowerCase('tr-TR'), m]))
  const yeni = temiz.filter((a) => !adaGore.has(a.toLocaleLowerCase('tr-TR')))
  const tekrarAcilacak = temiz
    .map((a) => adaGore.get(a.toLocaleLowerCase('tr-TR')))
    .filter((m): m is NonNullable<typeof m> => Boolean(m && !m.is_active))

  if (yeni.length) {
    const { error } = await supabase.from('subjects').insert(yeni.map((name) => ({ tenant_id: context.tenant.id, name })))
    if (error) return { error: dbHatasi(error.code, 'Eklenemedi.') }
  }
  if (tekrarAcilacak.length) {
    await supabase.from('subjects').update({ is_active: true }).in('id', tekrarAcilacak.map((m) => m.id)).eq('tenant_id', context.tenant.id)
  }
  yenile(slug)
  return { success: true }
}

export async function derslikEkle(slug: string, girdi: { name: string; capacity: number | null }): Promise<Sonuc> {
  const context = await baglam(slug)
  if (!context) return { error: YETKI_YOK }
  if (!isModuleEnabled(context, 'academics') || !hasFeature(context, 'academics.classrooms')) return { error: YETKI_YOK }
  const p = z.object({ name: ad, capacity: z.number().int().min(1).max(1000).nullable() }).safeParse(girdi)
  if (!p.success) return { error: p.error.issues[0]?.message ?? 'Bilgileri kontrol edin.' }
  const supabase = await createClient()
  const { error } = await supabase.from('classrooms').insert({
    tenant_id: context.tenant.id,
    branch_id: context.membership.branch_id,
    name: p.data.name,
    capacity: p.data.capacity,
  })
  if (error) return { error: dbHatasi(error.code, 'Eklenemedi.') }
  yenile(slug)
  return { success: true }
}

const ogretmenSchema = z.object({
  firstName: ad,
  lastName: ad,
  phone: z.string().trim().max(20).nullable(),
  rate: z.number().min(0).max(1_000_000).nullable(),
  rateType: z.enum(['per_session', 'monthly']),
  offDays: z.array(z.number().int().min(1).max(7)).max(7),
})

/** Ödeme türüne uygun çalışma şekli (Personel ekranında görünür). */
const CALISMA_SEKLI = { per_session: 'part_time', monthly: 'full_time' } as const

export async function ogretmenEkle(
  slug: string,
  girdi: {
    firstName: string
    lastName: string
    phone: string | null
    rate: number | null
    rateType: 'per_session' | 'monthly'
    offDays: number[]
  },
): Promise<Sonuc> {
  const context = await baglam(slug)
  if (!context) return { error: YETKI_YOK }
  if (!isModuleEnabled(context, 'hr')) return { error: YETKI_YOK }
  const p = ogretmenSchema.safeParse(girdi)
  if (!p.success) return { error: p.error.issues[0]?.message ?? 'Bilgileri kontrol edin.' }

  const hakEdis = isModuleEnabled(context, 'payroll')
  // Aylık maaş ayrı bir özellik; kapalıyken yalnız ders başı.
  if (hakEdis && p.data.rateType !== 'per_session' && !hasFeature(context, 'payroll.rate_types')) {
    return { error: 'Bu kurumda yalnız ders başı ücret tanımlanabilir.' }
  }

  const supabase = await createClient()
  const limit = await planLimitiAsildiMi(supabase, context.tenant.id, 'staff')
  if (limit) return { error: limit }

  const { data: personel, error } = await supabase
    .from('staff')
    .insert({
      tenant_id: context.tenant.id,
      branch_id: context.membership.branch_id,
      first_name: p.data.firstName,
      last_name: p.data.lastName,
      phone: p.data.phone ? normalizePhone(p.data.phone) : null,
      staff_type: 'teacher',
      employment_type: hakEdis ? CALISMA_SEKLI[p.data.rateType] : 'part_time',
      off_days: [...new Set(p.data.offDays)].sort((a, b) => a - b),
    })
    .select('id')
    .single()
  if (error || !personel) return { error: dbHatasi(error?.code, 'Öğretmen eklenemedi.') }

  if (p.data.rate != null && p.data.rate > 0 && hakEdis) {
    const { error: e2 } = await supabase.from('payroll_rates').insert({
      tenant_id: context.tenant.id,
      staff_id: personel.id,
      rate_type: p.data.rateType,
      amount: p.data.rate,
    })
    if (e2) return { error: 'Öğretmen eklendi ama ücreti kaydedilemedi; Hak Ediş ekranından ekleyin.' }
  }
  yenile(slug)
  return { success: true }
}

export async function paketEkle(
  slug: string,
  girdi: { name: string; lessonCount: number; sessionMinutes: number | null; price: number | null },
): Promise<Sonuc> {
  const context = await baglam(slug)
  if (!context) return { error: YETKI_YOK }
  if (!isModuleEnabled(context, 'lesson_packages')) return { error: YETKI_YOK }
  const p = z
    .object({
      name: ad,
      lessonCount: z.number().int().min(1, 'Ders sayısı en az 1 olmalı.').max(500),
      sessionMinutes: z.number().int().min(5).max(600).nullable(),
      price: z.number().min(0).max(10_000_000).nullable(),
    })
    .safeParse(girdi)
  if (!p.success) return { error: p.error.issues[0]?.message ?? 'Bilgileri kontrol edin.' }
  const supabase = await createClient()
  const { error } = await supabase.from('package_templates').insert({
    tenant_id: context.tenant.id,
    name: p.data.name,
    lesson_count: p.data.lessonCount,
    session_minutes: p.data.sessionMinutes,
    price: p.data.price ?? undefined,
    validity_days: hasFeature(context, 'lesson_packages.expiry')
      ? moduleSetting<number>(context, 'lesson_packages', 'default_validity_days') || null
      : null,
  })
  if (error) return { error: dbHatasi(error.code, 'Paket eklenemedi.') }
  yenile(slug)
  return { success: true }
}

/**
 * Ders başı ücretli kurumun standart ders ücreti (ders paketleri ayarı). Derse
 * özel ücret girilmemiş her ders bu tutarla hesaba yazılır; 0 ya da boş: yok.
 */
export async function standartUcretKaydet(slug: string, ucret: number | null): Promise<Sonuc> {
  const context = await baglam(slug)
  if (!context) return { error: YETKI_YOK }
  if (!hasFeature(context, 'lesson_packages.pay_per_lesson')) return { error: YETKI_YOK }
  const p = z.number().min(0, 'Ücret eksi olamaz.').max(1_000_000, 'Ücret çok yüksek.').nullable().safeParse(ucret)
  if (!p.success) return { error: p.error.issues[0]?.message ?? 'Ücreti kontrol edin.' }

  // set_module_config ayarların tamamını yazar: mevcutlarla birleştir.
  const ayarlar = normalizeSettings('lesson_packages', {
    ...resolveModuleSettings(context, 'lesson_packages'),
    default_lesson_fee: p.data ?? 0,
  })
  const supabase = await createClient()
  const { error } = await supabase.rpc('set_module_config', {
    p_tenant_id: context.tenant.id,
    p_module: 'lesson_packages',
    p_settings: ayarlar as never,
  })
  if (error) return { error: dbHatasi(error.code, 'Ders ücreti kaydedilemedi.') }
  yenile(slug)
  return { success: true }
}

export async function programEkle(
  slug: string,
  girdi: { name: string; subjectId: string | null; sessionMinutes: number | null; fee: number | null },
): Promise<Sonuc> {
  const context = await baglam(slug)
  if (!context) return { error: YETKI_YOK }
  if (!isModuleEnabled(context, 'academics')) return { error: YETKI_YOK }
  const p = z
    .object({
      name: ad,
      subjectId: z.uuid().nullable(),
      sessionMinutes: z.number().int().min(5).max(600).nullable(),
      fee: z.number().min(0).max(10_000_000).nullable(),
    })
    .safeParse(girdi)
  if (!p.success) return { error: p.error.issues[0]?.message ?? 'Bilgileri kontrol edin.' }
  const supabase = await createClient()
  if (p.data.subjectId) {
    const { data } = await supabase.from('subjects').select('id').eq('id', p.data.subjectId).eq('tenant_id', context.tenant.id).maybeSingle()
    if (!data) return { error: 'Branş bulunamadı.' }
  }
  const { error } = await supabase.from('courses').insert({
    tenant_id: context.tenant.id,
    name: p.data.name,
    subject_id: hasFeature(context, 'academics.subjects') ? p.data.subjectId : null,
    session_minutes: p.data.sessionMinutes ?? undefined,
    default_fee: hasFeature(context, 'academics.course_fee') ? p.data.fee : null,
  })
  if (error) return { error: dbHatasi(error.code, 'Program eklenemedi.') }
  yenile(slug)
  return { success: true }
}

/** Sihirbazda eklenen bir kaydı kaldırır (pasifleştirir / arşivler). */
export async function kayitKaldir(
  slug: string,
  tur: 'brans' | 'derslik' | 'ogretmen' | 'paket' | 'program',
  id: string,
): Promise<Sonuc> {
  const context = await baglam(slug)
  if (!context) return { error: YETKI_YOK }
  if (!z.uuid().safeParse(id).success) return { error: 'Geçersiz kayıt.' }
  const supabase = await createClient()
  const tid = context.tenant.id
  const sorgu =
    tur === 'brans' ? supabase.from('subjects').update({ is_active: false }).eq('id', id).eq('tenant_id', tid)
    : tur === 'derslik' ? supabase.from('classrooms').update({ is_active: false }).eq('id', id).eq('tenant_id', tid)
    : tur === 'paket' ? supabase.from('package_templates').update({ is_active: false }).eq('id', id).eq('tenant_id', tid)
    : tur === 'program' ? supabase.from('courses').update({ is_active: false }).eq('id', id).eq('tenant_id', tid)
    : supabase.from('staff').update({ deleted_at: new Date().toISOString(), status: 'left' }).eq('id', id).eq('tenant_id', tid)
  const { error } = await sorgu
  if (error) return { error: dbHatasi(error.code, 'Kaldırılamadı.') }
  yenile(slug)
  return { success: true }
}
