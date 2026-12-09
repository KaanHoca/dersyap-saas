'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { hasPermission, requireModuleContext } from '@/lib/auth/tenant-context'
import type { TenantContext } from '@/lib/auth/types'
import { hasFeature, ozellikKolonlari } from '@/lib/modules/features'
import { createClient } from '@/lib/supabase/server'
import { istanbulDateKey } from '@/lib/schedule'

export type EnstrumanFormState = {
  error?: string
  fieldErrors?: Record<string, string>
  success?: boolean
}

type Sonuc = { error?: string; success?: boolean }

const YETKI_YOK = 'Bu işlem için yetkiniz yok.'
const emptyNull = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? null : v)
const sayi = (mesaj: string) =>
  z.preprocess(
    (v) => (typeof v === 'string' && v.trim() !== '' ? Number(v) : emptyNull(v)),
    z.number({ message: mesaj }).min(0, mesaj).max(10_000_000, mesaj).nullable(),
  )

function fieldErrors(e: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {}
  for (const i of e.issues) {
    const f = i.path[0]
    if (typeof f === 'string' && !out[f]) out[f] = i.message
  }
  return out
}

function yetkisizMi(code: string | undefined) {
  return code === '42501' || code === 'PGRST301'
}

const schema = z.object({
  name: z.string().trim().min(1, 'Ad gerekli.').max(160),
  subjectId: z.preprocess(emptyNull, z.uuid().nullable()),
  brand: z.preprocess(emptyNull, z.string().trim().max(120).nullable()),
  serialNo: z.preprocess(emptyNull, z.string().trim().max(120).nullable()),
  condition: z.enum(['good', 'fair', 'repair'], { message: 'Durum seçin.' }),
  monthlyFee: sayi('Aylık bedel geçersiz.'),
  depositAmount: sayi('Depozito geçersiz.'),
  notes: z.preprocess(emptyNull, z.string().trim().max(1000).nullable()),
})

function toRow(context: TenantContext, d: z.infer<typeof schema>) {
  return ozellikKolonlari(context, {
    name: d.name,
    subject_id: d.subjectId,
    brand: d.brand,
    serial_no: d.serialNo,
    condition: d.condition,
    monthly_fee: d.monthlyFee,
    deposit_amount: d.depositAmount,
    notes: d.notes,
  }, {
    'instrument_rental.deposit': ['deposit_amount'],
  })
}

export async function enstrumanKaydet(
  tenantSlug: string,
  enstrumanId: string | null,
  _p: EnstrumanFormState,
  fd: FormData,
): Promise<EnstrumanFormState> {
  const parsed = schema.safeParse({
    name: fd.get('name'),
    subjectId: fd.get('subjectId'),
    brand: fd.get('brand'),
    serialNo: fd.get('serialNo'),
    condition: fd.get('condition'),
    monthlyFee: fd.get('monthlyFee'),
    depositAmount: fd.get('depositAmount'),
    notes: fd.get('notes'),
  })
  if (!parsed.success) return { error: 'Formu kontrol edin.', fieldErrors: fieldErrors(parsed.error) }

  const context = await requireModuleContext(tenantSlug, 'instrument_rental')
  if (!hasPermission(context, 'instrument_rental.instrument.manage')) return { error: YETKI_YOK }
  const supabase = await createClient()

  if (enstrumanId) {
    const { error } = await supabase.from('instruments').update(toRow(context, parsed.data))
      .eq('id', enstrumanId).eq('tenant_id', context.tenant.id)
    if (error) return { error: yetkisizMi(error.code) ? YETKI_YOK : 'Enstrüman güncellenemedi.' }
  } else {
    const { error } = await supabase.from('instruments').insert({
      tenant_id: context.tenant.id,
      branch_id: context.membership.branch_id,
      ...toRow(context, parsed.data),
    })
    if (error) return { error: yetkisizMi(error.code) ? YETKI_YOK : 'Enstrüman eklenemedi.' }
  }
  revalidatePath(`/${tenantSlug}/enstrumanlar`)
  return { success: true }
}

export async function enstrumanAktifligi(
  tenantSlug: string,
  enstrumanId: string,
  aktif: boolean,
): Promise<Sonuc> {
  const context = await requireModuleContext(tenantSlug, 'instrument_rental')
  if (!hasPermission(context, 'instrument_rental.instrument.manage')) return { error: YETKI_YOK }
  const supabase = await createClient()
  if (!aktif) {
    const { count } = await supabase.from('instrument_rentals').select('*', { count: 'exact', head: true })
      .eq('tenant_id', context.tenant.id).eq('instrument_id', enstrumanId).eq('status', 'active')
    if ((count ?? 0) > 0) return { error: 'Kiradaki enstrüman pasifleştirilemez; önce iade alın.' }
  }
  const { error } = await supabase.from('instruments').update({ is_active: aktif })
    .eq('id', enstrumanId).eq('tenant_id', context.tenant.id)
  if (error) return { error: yetkisizMi(error.code) ? YETKI_YOK : 'İşlem tamamlanamadı.' }
  revalidatePath(`/${tenantSlug}/enstrumanlar`)
  return { success: true }
}

const kiraSchema = z.object({
  instrumentId: z.uuid(),
  studentId: z.uuid({ message: 'Öğrenci seçin.' }),
  startsOn: z.iso.date({ message: 'Başlangıç tarihi geçersiz.' }),
  months: z.preprocess(
    (v) => (typeof v === 'number' ? v : null),
    z.number().int().min(1, 'Ay sayısı 1–60 olmalı.').max(60, 'Ay sayısı 1–60 olmalı.').nullable(),
  ),
  monthlyFee: z.number().min(0, 'Aylık bedel geçersiz.').max(10_000_000).nullable(),
  depositAmount: z.number().min(0, 'Depozito geçersiz.').max(10_000_000).nullable(),
  createContract: z.boolean(),
})

export type KiralaGirdi = {
  instrumentId: string
  studentId: string
  startsOn: string
  months: number | null
  monthlyFee: number | null
  depositAmount: number | null
  createContract: boolean
}

export async function kirala(tenantSlug: string, girdi: KiralaGirdi): Promise<Sonuc> {
  const parsed = kiraSchema.safeParse(girdi)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Formu kontrol edin.' }
  const d = parsed.data

  const context = await requireModuleContext(tenantSlug, 'instrument_rental')
  if (!hasPermission(context, 'instrument_rental.instrument.manage')) return { error: YETKI_YOK }
  const supabase = await createClient()

  const faturala = hasFeature(context, 'instrument_rental.billing') && d.createContract && d.months !== null
  const depozito = hasFeature(context, 'instrument_rental.deposit') ? d.depositAmount : null

  const { error } = await supabase.rpc('rent_instrument', {
    p_instrument_id: d.instrumentId,
    p_student_id: d.studentId,
    p_starts_on: d.startsOn,
    p_months: d.months ?? undefined,
    p_monthly_fee: d.monthlyFee ?? undefined,
    p_deposit_amount: depozito ?? undefined,
    p_create_contract: faturala,
  })
  if (error) {
    if (error.code === '23505') return { error: 'Bu enstrüman zaten kirada.' }
    if (yetkisizMi(error.code) || error.code === '42501') return { error: YETKI_YOK }
    if (error.code === 'P0001' || error.code === '22023') return { error: error.message }
    return { error: 'Kiralama oluşturulamadı.' }
  }
  revalidatePath(`/${tenantSlug}/enstrumanlar`)
  return { success: true }
}

export async function iadeAl(
  tenantSlug: string,
  kiraId: string,
  depozitoIade: boolean,
): Promise<Sonuc> {
  const context = await requireModuleContext(tenantSlug, 'instrument_rental')
  if (!hasPermission(context, 'instrument_rental.instrument.manage')) return { error: YETKI_YOK }
  const supabase = await createClient()
  const guncel = ozellikKolonlari(context, {
    status: 'returned',
    returned_on: istanbulDateKey(new Date()),
    deposit_returned: depozitoIade,
  }, {
    'instrument_rental.deposit': ['deposit_returned'],
  })
  const { error } = await supabase.from('instrument_rentals').update(guncel)
    .eq('id', kiraId).eq('tenant_id', context.tenant.id).eq('status', 'active')
  if (error) return { error: yetkisizMi(error.code) ? YETKI_YOK : 'İade alınamadı.' }
  revalidatePath(`/${tenantSlug}/enstrumanlar`)
  return { success: true }
}
