'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { hasPermission, requireModuleContext } from '@/lib/auth/tenant-context'
import { hasFeature } from '@/lib/modules/features'
import { createClient } from '@/lib/supabase/server'
import { OLAY_ETIKETLERI } from '../etiketler'

export type SablonFormState = {
  error?: string
  fieldErrors?: Record<string, string>
  success?: boolean
}

const emptyNull = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? null : v)

const schema = z.object({
  eventCode: z.enum(['session_cancelled', 'makeup_scheduled', 'lesson_reminder', 'package_low', 'installment_overdue']),
  subject: z.preprocess(emptyNull, z.string().trim().max(200, 'Konu çok uzun.').nullable()),
  body: z.string().trim().min(1, 'Metin gerekli.').max(2000, 'Metin en çok 2000 karakter olabilir.'),
  isActive: z.boolean(),
})

async function kapi(tenantSlug: string) {
  const context = await requireModuleContext(tenantSlug, 'communication')
  if (!hasPermission(context, 'communication.announcement.manage')) return { error: 'Bu işlem için yetkiniz yok.' as const }
  if (!hasFeature(context, 'communication.auto_notifications')) return { error: 'Otomatik bildirimler bu kurumda kapalı.' as const }
  return { context }
}

export async function sablonKaydet(
  tenantSlug: string,
  input: { eventCode: string; subject: string; body: string; isActive: boolean },
): Promise<SablonFormState> {
  const parsed = schema.safeParse(input)
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {}
    for (const i of parsed.error.issues) {
      const f = i.path[0]
      if (typeof f === 'string' && !fieldErrors[f]) fieldErrors[f] = i.message
    }
    return { error: 'Formu kontrol edin.', fieldErrors }
  }
  const d = parsed.data
  const k = await kapi(tenantSlug)
  if ('error' in k) return { error: k.error }
  const { context } = k

  const supabase = await createClient()
  const { data: mevcut, error: okuHata } = await supabase.from('message_templates').select('id')
    .eq('tenant_id', context.tenant.id).eq('event_code', d.eventCode).maybeSingle()
  if (okuHata) {
    if (okuHata.code === '42501' || okuHata.code === 'PGRST301') return { error: 'Bu işlem için yetkiniz yok.' }
    return { error: 'Şablon kaydedilemedi.' }
  }

  const satir = { subject: d.subject, body: d.body, is_active: d.isActive }
  const { error } = mevcut
    ? await supabase.from('message_templates').update(satir)
        .eq('id', mevcut.id).eq('tenant_id', context.tenant.id)
    : await supabase.from('message_templates').insert({
        tenant_id: context.tenant.id,
        event_code: d.eventCode,
        name: OLAY_ETIKETLERI[d.eventCode],
        ...satir,
      })
  if (error) {
    if (error.code === '42501' || error.code === 'PGRST301') return { error: 'Bu işlem için yetkiniz yok.' }
    return { error: 'Şablon kaydedilemedi.' }
  }
  revalidatePath(`/${tenantSlug}/mesajlar/sablonlar`)
  return { success: true }
}

/** Kurum şablonunu siler; olay yerleşik metne döner. */
export async function sablonVarsayilanaDon(
  tenantSlug: string,
  eventCode: string,
): Promise<{ error?: string; success?: boolean }> {
  if (!(eventCode in OLAY_ETIKETLERI)) return { error: 'Geçersiz olay.' }
  const k = await kapi(tenantSlug)
  if ('error' in k) return { error: k.error }
  const supabase = await createClient()
  const { error } = await supabase.from('message_templates').delete()
    .eq('tenant_id', k.context.tenant.id).eq('event_code', eventCode)
  if (error) {
    if (error.code === '42501' || error.code === 'PGRST301') return { error: 'Bu işlem için yetkiniz yok.' }
    return { error: 'Varsayılana dönülemedi.' }
  }
  revalidatePath(`/${tenantSlug}/mesajlar/sablonlar`)
  return { success: true }
}
