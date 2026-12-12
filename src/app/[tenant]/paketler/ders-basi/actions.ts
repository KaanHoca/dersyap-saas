'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { hasPermission, isModuleEnabled, requireFeature, requireModuleContext } from '@/lib/auth/tenant-context'
import type { HesapDokumu } from '@/lib/ders-hesabi'
import { hasFeature } from '@/lib/modules/features'
import { createClient } from '@/lib/supabase/server'

export type DersOdemeState = {
  error?: string
  fieldErrors?: Record<string, string>
  success?: boolean
}

function yenile(tenantSlug: string, ogrenciId: string) {
  revalidatePath(`/${tenantSlug}/paketler/ders-basi`)
  revalidatePath(`/${tenantSlug}/ogrenciler/${ogrenciId}`)
  revalidatePath(`/${tenantSlug}/tahsilat`)
}

/** Bir öğrencinin bir dersteki hesabının dökümü (dersler + ödemeler). */
export async function dersHesabiDokumu(
  tenantSlug: string,
  ogrenciId: string,
  grupId: string,
): Promise<{ error?: string; dokum?: HesapDokumu }> {
  if (!z.uuid().safeParse(ogrenciId).success || !z.uuid().safeParse(grupId).success) {
    return { error: 'Kayıt bulunamadı.' }
  }
  const context = await requireModuleContext(tenantSlug, 'lesson_packages')
  requireFeature(context, 'lesson_packages.pay_per_lesson')
  if (!isModuleEnabled(context, 'finance') || !hasPermission(context, 'finance.payment.read')) {
    return { error: 'Bu işlem için yetkiniz yok.' }
  }

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('lesson_account_detail', {
    p_student_id: ogrenciId,
    p_class_group_id: grupId,
  })
  if (error) {
    if (error.code === '42501') return { error: 'Bu işlem için yetkiniz yok.' }
    if (error.code === '22023') return { error: error.message }
    console.error('lesson_account_detail', error)
    return { error: 'Ders hesabı alınamadı.' }
  }
  return { dokum: data as unknown as HesapDokumu }
}

const bosNull = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? null : v)
const num = (v: unknown) => {
  if (typeof v !== 'string' || v.trim() === '') return null
  const n = Number(v.replace(',', '.'))
  return Number.isFinite(n) ? n : v
}

const odemeSchema = z.object({
  ogrenciId: z.uuid(),
  grupId: z.uuid(),
  adet: z.preprocess(num, z.number({ message: 'Ders sayısı girin.' }).int('Tam sayı girin.').min(1, 'En az 1 ders.').max(500, 'En fazla 500 ders.')),
  tutar: z.preprocess(num, z.number({ message: 'Tutar geçersiz.' }).positive('Tutar 0’dan büyük olmalı.').max(10_000_000).nullable()),
  tarih: z.iso.date({ message: 'Ödeme tarihi gerekli.' }),
  yontem: z.enum(['cash', 'card', 'transfer', 'other']),
  referans: z.preprocess(bosNull, z.string().trim().max(120).nullable()),
  not: z.preprocess(bosNull, z.string().trim().max(500).nullable()),
})

/** N ders ödemesi: önce ödenmemiş dersler kapanır, artanı peşin ders olur. */
export async function dersOdemesiAl(tenantSlug: string, fd: FormData): Promise<DersOdemeState> {
  const parsed = odemeSchema.safeParse({
    ogrenciId: fd.get('ogrenciId'),
    grupId: fd.get('grupId'),
    adet: fd.get('adet'),
    tutar: fd.get('tutar'),
    tarih: fd.get('tarih'),
    yontem: fd.get('yontem') ?? 'cash',
    referans: fd.get('referans'),
    not: fd.get('not'),
  })
  if (!parsed.success) {
    const out: Record<string, string> = {}
    for (const i of parsed.error.issues) {
      const f = i.path[0]
      if (typeof f === 'string' && !out[f]) out[f] = i.message
    }
    return { error: 'Formu kontrol edin.', fieldErrors: out }
  }

  const context = await requireModuleContext(tenantSlug, 'lesson_packages')
  requireFeature(context, 'lesson_packages.pay_per_lesson')
  if (!isModuleEnabled(context, 'finance') || !hasPermission(context, 'finance.payment.create')) {
    return { error: 'Tahsilat için yetkiniz yok.' }
  }
  // Ödeme yöntemi/referans kapalıyken yazılmaz; yöntem varsayılana (nakit) düşer.
  const detay = hasFeature(context, 'finance.payment_details')
  const d = parsed.data

  const supabase = await createClient()
  const { error } = await supabase.rpc('pay_lessons', {
    p_student_id: d.ogrenciId,
    p_class_group_id: d.grupId,
    p_lesson_count: d.adet,
    p_amount: d.tutar ?? undefined,
    p_paid_at: d.tarih,
    p_method: detay ? d.yontem : undefined,
    p_reference: detay ? (d.referans ?? undefined) : undefined,
    p_notes: d.not ?? undefined,
  })
  if (error) {
    if (error.code === '42501' || error.code === 'PGRST301') return { error: 'Tahsilat için yetkiniz yok.' }
    if (error.code === 'P0001' || error.code === '22023') return { error: error.message }
    console.error('pay_lessons', error)
    return { error: 'Ödeme kaydedilemedi.' }
  }

  yenile(tenantSlug, d.ogrenciId)
  return { success: true }
}

/** Ders ödemesini siler; hesap kendiliğinden yeniden hesaplanır. */
export async function dersOdemesiSil(
  tenantSlug: string,
  ogrenciId: string,
  odemeId: string,
): Promise<{ error?: string; success?: boolean }> {
  if (!z.uuid().safeParse(odemeId).success) return { error: 'Ödeme bulunamadı.' }
  const context = await requireModuleContext(tenantSlug, 'finance')
  if (!hasPermission(context, 'finance.payment.delete')) return { error: 'Silme için yetkiniz yok.' }

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('payments')
    .delete()
    .eq('id', odemeId)
    .eq('tenant_id', context.tenant.id)
    .is('contract_id', null)
    .select('id')
  if (error) {
    if (error.code === '42501' || error.code === 'PGRST301') return { error: 'Silme için yetkiniz yok.' }
    console.error('payments.delete', error)
    return { error: 'Ödeme silinemedi.' }
  }
  if (!data?.length) return { error: 'Ödeme bulunamadı.' }

  yenile(tenantSlug, ogrenciId)
  return { success: true }
}
