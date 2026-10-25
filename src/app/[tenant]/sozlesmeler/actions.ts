'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { getCurrentUser, requireModuleContext } from '@/lib/auth/tenant-context'
import { hasFeature, ozellikKolonlari } from '@/lib/modules/features'
import { createClient } from '@/lib/supabase/server'

export type SozlesmeFormState = {
  error?: string
  fieldErrors?: Record<string, string>
  success?: boolean
  createdId?: string
}

const bosNull = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? null : v)
const num = (v: unknown) => {
  if (typeof v !== 'string' || v.trim() === '') return undefined
  const n = Number(v.replace(',', '.'))
  return Number.isFinite(n) ? n : v
}

const schema = z.object({
  studentId: z.uuid({ message: 'Öğrenci seçin.' }),
  classGroupId: z.preprocess(bosNull, z.uuid().nullable()),
  guardianId: z.preprocess(bosNull, z.uuid().nullable()),
  title: z.preprocess(bosNull, z.string().trim().max(120).nullable()),
  grossAmount: z.preprocess(num, z.number().min(0, 'Tutar 0 veya üzeri olmalı.')),
  discountAmount: z.preprocess(num, z.number().min(0).default(0)),
  installmentCount: z.preprocess(num, z.number().int().min(1, 'En az 1 taksit.').max(60, 'En fazla 60 taksit.')),
  firstDueDate: z.iso.date({ message: 'İlk vade tarihi gerekli.' }),
})

export async function sozlesmeOlustur(
  tenantSlug: string,
  _p: SozlesmeFormState,
  fd: FormData,
): Promise<SozlesmeFormState> {
  const context = await requireModuleContext(tenantSlug, 'finance')
  // Kapalı özelliklerin alanı formda yoktur; gelen değer yok sayılır.
  const discounts = hasFeature(context, 'finance.discounts')
  const installments = hasFeature(context, 'finance.installments')

  const parsed = schema.safeParse({
    studentId: fd.get('studentId'),
    classGroupId: fd.get('classGroupId'),
    guardianId: fd.get('guardianId'),
    title: fd.get('title'),
    grossAmount: fd.get('grossAmount'),
    discountAmount: discounts ? fd.get('discountAmount') || '0' : '0',
    installmentCount: installments ? fd.get('installmentCount') : '1',
    firstDueDate: fd.get('firstDueDate'),
  })

  if (!parsed.success) {
    const out: Record<string, string> = {}
    for (const i of parsed.error.issues) {
      const f = i.path[0]
      if (typeof f === 'string' && !out[f]) out[f] = i.message
    }
    return { error: 'Formu kontrol edin.', fieldErrors: out }
  }

  const d = parsed.data
  if (d.discountAmount > d.grossAmount) {
    return { error: 'İndirim tutardan büyük olamaz.', fieldErrors: { discountAmount: 'İndirim tutardan büyük olamaz.' } }
  }

  const supabase = await createClient()

  const { data, error } = await supabase.rpc('create_fee_contract', {
    p_student_id: d.studentId,
    p_gross_amount: d.grossAmount,
    p_discount_amount: d.discountAmount,
    p_installment_count: d.installmentCount,
    p_first_due_date: d.firstDueDate,
    p_class_group_id: d.classGroupId ?? undefined,
    p_guardian_id: d.guardianId ?? undefined,
    p_title: d.title ?? undefined,
  })

  if (error || !data) {
    if (error) console.error('create_fee_contract', error)
    if (error?.code === '42501' || error?.code === 'PGRST301') return { error: 'Bu işlem için yetkiniz yok.' }
    return { error: 'Sözleşme oluşturulamadı. Lütfen tekrar deneyin.' }
  }

  revalidatePath(`/${tenantSlug}/sozlesmeler`)
  return { success: true, createdId: (data as { id: string }).id }
}

const paymentSchema = z.object({
  installmentId: z.preprocess(bosNull, z.uuid().nullable()),
  amount: z.preprocess(num, z.number().positive('Tutar 0’dan büyük olmalı.')),
  paidAt: z.iso.date(),
  method: z.enum(['cash', 'card', 'transfer', 'other']),
  reference: z.preprocess(bosNull, z.string().trim().max(120).nullable()),
})

/** Sözleşmeye tahsilat ekler. Trigger taksit bakiyesini günceller. */
export async function tahsilatEkle(
  tenantSlug: string,
  contractId: string,
  studentId: string,
  _p: SozlesmeFormState,
  fd: FormData,
): Promise<SozlesmeFormState> {
  const context = await requireModuleContext(tenantSlug, 'finance')
  const paymentDetails = hasFeature(context, 'finance.payment_details')

  const parsed = paymentSchema.safeParse({
    installmentId: fd.get('installmentId'),
    amount: fd.get('amount'),
    paidAt: fd.get('paidAt'),
    method: fd.get('method') ?? 'cash',
    reference: fd.get('reference'),
  })

  if (!parsed.success) {
    const out: Record<string, string> = {}
    for (const i of parsed.error.issues) {
      const f = i.path[0]
      if (typeof f === 'string' && !out[f]) out[f] = i.message
    }
    return { error: 'Formu kontrol edin.', fieldErrors: out }
  }

  const supabase = await createClient()

  // Sözleşme bu kuruma ait mi? (RLS'e ek güvence; öğrenci de sözleşmeden alınır.)
  const { data: contract } = await supabase
    .from('fee_contracts')
    .select('id, student_id')
    .eq('id', contractId)
    .eq('tenant_id', context.tenant.id)
    .is('deleted_at', null)
    .maybeSingle()
  if (!contract) return { error: 'Sözleşme bulunamadı.' }

  // Ödeme yöntemi/referans kapalıyken bu kolonlar yazılmaz; yöntem DB
  // varsayılanına ('cash') düşer.
  const row = ozellikKolonlari(
    context,
    {
      tenant_id: context.tenant.id,
      contract_id: contractId,
      installment_id: parsed.data.installmentId,
      student_id: contract.student_id ?? studentId,
      amount: parsed.data.amount,
      paid_at: parsed.data.paidAt,
      method: parsed.data.method,
      reference: parsed.data.reference,
    },
    { 'finance.payment_details': ['method', 'reference'] },
  )

  const { error } = await supabase.from('payments').insert(row)

  if (error) {
    console.error('payments.insert', error)
    if (error.code === '42501' || error.code === 'PGRST301') return { error: 'Tahsilat için yetkiniz yok.' }
    return { error: 'Tahsilat kaydedilemedi.' }
  }

  // Denetim kaydı (kritik mali işlem). actor_user_id, RLS with-check gereği
  // oturumdaki kullanıcı olmalı. Hata olursa tahsilatı bozmasın diye yutuluyor.
  const user = await getCurrentUser()
  if (user) {
    await supabase.from('audit_logs').insert({
      tenant_id: context.tenant.id,
      actor_user_id: user.id,
      action: 'payment.created',
      entity_type: 'contract',
      entity_id: contractId,
      changes: paymentDetails
        ? { amount: parsed.data.amount, method: parsed.data.method }
        : { amount: parsed.data.amount },
    })
  }

  revalidatePath(`/${tenantSlug}/sozlesmeler/${contractId}`)
  revalidatePath(`/${tenantSlug}/tahsilat`)
  return { success: true }
}

export async function tahsilatSil(
  tenantSlug: string,
  contractId: string,
  paymentId: string,
): Promise<{ error?: string; success?: boolean }> {
  const context = await requireModuleContext(tenantSlug, 'finance')
  const supabase = await createClient()
  const { error } = await supabase
    .from('payments')
    .delete()
    .eq('id', paymentId)
    .eq('contract_id', contractId)
    .eq('tenant_id', context.tenant.id)
  if (error) {
    console.error('payments.delete', error)
    if (error.code === '42501' || error.code === 'PGRST301') return { error: 'Silme için yetkiniz yok.' }
    return { error: 'Tahsilat silinemedi.' }
  }
  revalidatePath(`/${tenantSlug}/sozlesmeler/${contractId}`)
  revalidatePath(`/${tenantSlug}/tahsilat`)
  return { success: true }
}
