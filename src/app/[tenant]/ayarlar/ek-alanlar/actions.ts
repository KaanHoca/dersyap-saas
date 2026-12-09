'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { hasPermission, requireModuleContext } from '@/lib/auth/tenant-context'
import { createClient } from '@/lib/supabase/server'

export type AlanFormState = {
  error?: string
  fieldErrors?: Record<string, string>
  success?: boolean
}

const emptyNull = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? null : v)

const TIPLER = ['text', 'number', 'date', 'boolean', 'select', 'multiselect', 'textarea', 'phone', 'email'] as const

const schema = z.object({
  label: z.string().trim().min(1, 'Etiket gerekli.').max(80, 'Etiket en fazla 80 karakter olabilir.'),
  fieldKey: z
    .string()
    .trim()
    .regex(/^[a-z][a-z0-9_]{0,40}$/, 'Anahtar küçük harfle başlamalı; yalnız a-z, 0-9 ve _ içerebilir (en fazla 41 karakter).'),
  fieldType: z.enum(TIPLER, { message: 'Alan türü seçin.' }),
  options: z.string(),
  helpText: z.preprocess(emptyNull, z.string().trim().max(200).nullable()),
  isRequired: z.boolean(),
  sortOrder: z.coerce.number().int().min(0).max(9999),
})

function fieldErrors(e: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {}
  for (const i of e.issues) {
    const f = i.path[0]
    if (typeof f === 'string' && !out[f]) out[f] = i.message
  }
  return out
}

function parse(fd: FormData) {
  const parsed = schema.safeParse({
    label: fd.get('label'),
    fieldKey: fd.get('fieldKey'),
    fieldType: fd.get('fieldType'),
    options: String(fd.get('options') ?? ''),
    helpText: fd.get('helpText'),
    isRequired: fd.get('isRequired') === 'on',
    sortOrder: fd.get('sortOrder') || 0,
  })
  if (!parsed.success) return { errors: fieldErrors(parsed.error) } as const

  const secenekler = [
    ...new Set(
      parsed.data.options
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  ]
  const secimli = parsed.data.fieldType === 'select' || parsed.data.fieldType === 'multiselect'
  if (secimli && secenekler.length === 0) {
    return { errors: { options: 'En az bir seçenek girin (her satıra bir seçenek).' } } as const
  }
  if (secenekler.some((s) => s.length > 80)) {
    return { errors: { options: 'Her seçenek en fazla 80 karakter olabilir.' } } as const
  }
  return { data: parsed.data, options: secimli ? secenekler : [] } as const
}

function dbHata(code: string | undefined): string {
  if (code === '23505') return 'Bu anahtarla başka bir alan zaten var.'
  if (code === '42501' || code === 'PGRST301') return 'Bu işlem için yetkiniz yok.'
  return 'Kayıt tamamlanamadı. Lütfen tekrar deneyin.'
}

async function yetkiliBaglam(tenantSlug: string) {
  const context = await requireModuleContext(tenantSlug, 'students')
  if (!hasPermission(context, 'core.tenant.update')) return null
  return context
}

export async function alanEkle(tenantSlug: string, _p: AlanFormState, fd: FormData): Promise<AlanFormState> {
  const r = parse(fd)
  if ('errors' in r) return { error: 'Formu kontrol edin.', fieldErrors: r.errors }
  const context = await yetkiliBaglam(tenantSlug)
  if (!context) return { error: 'Bu işlem için yetkiniz yok.' }
  const supabase = await createClient()
  const { error } = await supabase.from('custom_field_definitions').insert({
    tenant_id: context.tenant.id,
    entity_type: 'student',
    field_key: r.data.fieldKey,
    label: r.data.label,
    field_type: r.data.fieldType,
    options: r.options,
    help_text: r.data.helpText,
    is_required: r.data.isRequired,
    sort_order: r.data.sortOrder,
  })
  if (error) {
    console.error('Ek alan eklenemedi:', error.message)
    return error.code === '23505'
      ? { error: dbHata(error.code), fieldErrors: { fieldKey: 'Bu anahtar zaten kullanılıyor.' } }
      : { error: dbHata(error.code) }
  }
  revalidatePath(`/${tenantSlug}/ayarlar/ek-alanlar`)
  return { success: true }
}

/** Anahtar (field_key) değiştirilmez: kayıtlı öğrenci değerleri o anahtara bağlı. */
export async function alanGuncelle(
  tenantSlug: string,
  alanId: string,
  _p: AlanFormState,
  fd: FormData,
): Promise<AlanFormState> {
  const r = parse(fd)
  if ('errors' in r) return { error: 'Formu kontrol edin.', fieldErrors: r.errors }
  const context = await yetkiliBaglam(tenantSlug)
  if (!context) return { error: 'Bu işlem için yetkiniz yok.' }
  const supabase = await createClient()
  const { error } = await supabase
    .from('custom_field_definitions')
    .update({
      label: r.data.label,
      field_type: r.data.fieldType,
      options: r.options,
      help_text: r.data.helpText,
      is_required: r.data.isRequired,
      sort_order: r.data.sortOrder,
    })
    .eq('id', alanId)
    .eq('tenant_id', context.tenant.id)
  if (error) {
    console.error('Ek alan güncellenemedi:', error.message)
    return { error: dbHata(error.code) }
  }
  revalidatePath(`/${tenantSlug}/ayarlar/ek-alanlar`)
  return { success: true }
}

export async function alanDurumDegistir(
  tenantSlug: string,
  alanId: string,
  etkin: boolean,
): Promise<{ error?: string; success?: boolean }> {
  const context = await yetkiliBaglam(tenantSlug)
  if (!context) return { error: 'Bu işlem için yetkiniz yok.' }
  const supabase = await createClient()
  const { error } = await supabase
    .from('custom_field_definitions')
    .update({ is_active: etkin })
    .eq('id', alanId)
    .eq('tenant_id', context.tenant.id)
  if (error) {
    console.error('Ek alan durumu değiştirilemedi:', error.message)
    return { error: dbHata(error.code) }
  }
  revalidatePath(`/${tenantSlug}/ayarlar/ek-alanlar`)
  return { success: true }
}
