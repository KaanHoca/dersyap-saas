'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { requireFeature, requireModuleContext } from '@/lib/auth/tenant-context'

/** Branş ekranı Eğitim modülünün "Branşlar" özelliğine bağlı. */
async function branslarBaglami(tenantSlug: string) {
  const context = await requireModuleContext(tenantSlug, 'academics')
  requireFeature(context, 'academics.subjects')
  return context
}
import { createClient } from '@/lib/supabase/server'

export type BransFormState = {
  error?: string
  fieldErrors?: Record<string, string>
  /** Dialog'un başarıda kapanabilmesi için; boş {} başlangıç durumundan ayırır. */
  success?: boolean
}

const bosNull = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? null : v)

const schema = z.object({
  name: z.string().trim().min(2, 'Branş adı en az 2 karakter olmalı.').max(80),
  code: z.preprocess(bosNull, z.string().trim().max(20).nullable()),
  // Takvimde dersleri renkle ayırmak için; boşsa palette'den atanır.
  color: z.preprocess(
    bosNull,
    z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/, 'Geçerli bir renk seçin.')
      .nullable(),
  ),
})

function parse(formData: FormData) {
  return schema.safeParse({
    name: formData.get('name'),
    code: formData.get('code'),
    color: formData.get('color'),
  })
}

function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {}
  for (const issue of error.issues) {
    const f = issue.path[0]
    if (typeof f === 'string' && !out[f]) out[f] = issue.message
  }
  return out
}

function translateDbError(code: string | undefined, message: string): string {
  if (code === '23505' && message.includes('subjects_name_unique')) {
    return 'Bu isimde bir branş zaten var.'
  }
  if (code === '42501' || code === 'PGRST301') return 'Bu işlem için yetkiniz yok.'
  return 'İşlem tamamlanamadı. Lütfen tekrar deneyin.'
}

export async function bransEkle(
  tenantSlug: string,
  _prev: BransFormState,
  formData: FormData,
): Promise<BransFormState> {
  const parsed = parse(formData)
  if (!parsed.success) {
    return { error: 'Formu kontrol edin.', fieldErrors: fieldErrors(parsed.error) }
  }

  const context = await branslarBaglami(tenantSlug)
  const supabase = await createClient()

  const { error } = await supabase.from('subjects').insert({
    tenant_id: context.tenant.id,
    name: parsed.data.name,
    code: parsed.data.code,
    color: parsed.data.color,
  })

  if (error) {
    return { error: translateDbError(error.code, error.message) }
  }

  revalidatePath(`/${tenantSlug}/branslar`)
  return { success: true }
}

export async function bransGuncelle(
  tenantSlug: string,
  bransId: string,
  _prev: BransFormState,
  formData: FormData,
): Promise<BransFormState> {
  const parsed = parse(formData)
  if (!parsed.success) {
    return { error: 'Formu kontrol edin.', fieldErrors: fieldErrors(parsed.error) }
  }

  const context = await branslarBaglami(tenantSlug)
  const supabase = await createClient()
  const { error } = await supabase
    .from('subjects')
    .update({
      name: parsed.data.name,
      code: parsed.data.code,
      color: parsed.data.color,
    })
    .eq('id', bransId)
    .eq('tenant_id', context.tenant.id)

  if (error) {
    return { error: translateDbError(error.code, error.message) }
  }

  revalidatePath(`/${tenantSlug}/branslar`)
  return { success: true }
}

/**
 * Branşı pasifleştirir (is_active=false). Silmiyoruz: programlar ve gruplar
 * branşa bağlı olabilir, silmek geçmiş kayıtları koparır. Pasif branş yeni
 * seçimlerde görünmez ama mevcut bağlar korunur.
 */
export async function bransPasiflestir(tenantSlug: string, bransId: string): Promise<BransFormState> {
  const context = await branslarBaglami(tenantSlug)
  const supabase = await createClient()
  const { error } = await supabase
    .from('subjects')
    .update({ is_active: false })
    .eq('id', bransId)
    .eq('tenant_id', context.tenant.id)

  if (error) {
    return { error: translateDbError(error.code, error.message) }
  }

  revalidatePath(`/${tenantSlug}/branslar`)
  return { success: true }
}
