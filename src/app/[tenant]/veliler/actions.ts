'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { requireTenantContext } from '@/lib/auth/tenant-context'
import { normalizePhone } from '@/lib/format'
import { createClient } from '@/lib/supabase/server'

export type VeliFormState = {
  error?: string
  fieldErrors?: Record<string, string>
  success?: boolean
}

const bosNull = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? null : v)

const schema = z.object({
  firstName: z.string().trim().min(2, 'Ad en az 2 karakter olmalı.').max(80),
  lastName: z.string().trim().min(2, 'Soyad en az 2 karakter olmalı.').max(80),
  phone: z.preprocess(bosNull, z.string().trim().max(20).nullable()),
  phoneAlt: z.preprocess(bosNull, z.string().trim().max(20).nullable()),
  email: z.preprocess(bosNull, z.email({ message: 'Geçerli bir e-posta girin.' }).nullable()),
  occupation: z.preprocess(bosNull, z.string().trim().max(80).nullable()),
})

function parse(fd: FormData) {
  return schema.safeParse({
    firstName: fd.get('firstName'),
    lastName: fd.get('lastName'),
    phone: fd.get('phone'),
    phoneAlt: fd.get('phoneAlt'),
    email: fd.get('email'),
    occupation: fd.get('occupation'),
  })
}

function fieldErrors(e: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {}
  for (const i of e.issues) {
    const f = i.path[0]
    if (typeof f === 'string' && !out[f]) out[f] = i.message
  }
  return out
}

export async function veliGuncelle(
  tenantSlug: string,
  veliId: string,
  _p: VeliFormState,
  fd: FormData,
): Promise<VeliFormState> {
  const parsed = parse(fd)
  if (!parsed.success) return { error: 'Formu kontrol edin.', fieldErrors: fieldErrors(parsed.error) }

  await requireTenantContext(tenantSlug)
  const supabase = await createClient()
  const { error } = await supabase
    .from('guardians')
    .update({
      first_name: parsed.data.firstName,
      last_name: parsed.data.lastName,
      phone: normalizePhone(parsed.data.phone),
      phone_alt: normalizePhone(parsed.data.phoneAlt),
      email: parsed.data.email,
      occupation: parsed.data.occupation,
    })
    .eq('id', veliId)

  if (error) {
    if (error.code === '42501' || error.code === 'PGRST301') return { error: 'Bu işlem için yetkiniz yok.' }
    return { error: 'İşlem tamamlanamadı. Lütfen tekrar deneyin.' }
  }

  revalidatePath(`/${tenantSlug}/veliler`)
  return { success: true }
}
