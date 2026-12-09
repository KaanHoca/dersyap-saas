'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { requireFeature, requireModuleContext } from '@/lib/auth/tenant-context'
import { ozellikKolonlari } from '@/lib/modules/features'

/** Derslik ekranı Eğitim modülünün "Derslikler" özelliğine bağlı. */
async function dersliklerBaglami(tenantSlug: string) {
  const context = await requireModuleContext(tenantSlug, 'academics')
  requireFeature(context, 'academics.classrooms')
  return context
}
import { createClient } from '@/lib/supabase/server'

export type DerslikFormState = {
  error?: string
  fieldErrors?: Record<string, string>
  success?: boolean
}

const bosNull = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? null : v)
const sayiNull = (v: unknown) => {
  if (typeof v !== 'string' || v.trim() === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : v
}

const schema = z.object({
  name: z.string().trim().min(1, 'Derslik adı gerekli.').max(80),
  capacity: z.preprocess(sayiNull, z.number().int().min(1).max(1000).nullable()),
  branchId: z.preprocess(bosNull, z.uuid().nullable()),
  equipment: z.array(z.string().max(40, 'Her donanım en çok 40 karakter olmalı.')).max(20, 'En çok 20 donanım girilebilir.'),
})

/** Virgülle ayrılmış metin → kırpılmış, boşsuz, tekrarsız dizi. */
function donanimListesi(v: FormDataEntryValue | null): string[] {
  if (typeof v !== 'string') return []
  const out: string[] = []
  for (const parca of v.split(',')) {
    const t = parca.trim()
    if (t && !out.includes(t)) out.push(t)
  }
  return out
}

function parse(fd: FormData) {
  return schema.safeParse({
    name: fd.get('name'),
    capacity: fd.get('capacity'),
    branchId: fd.get('branchId'),
    equipment: donanimListesi(fd.get('equipment')),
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

function dbErr(code: string | undefined, msg: string): string {
  if (code === '23505' && msg.includes('classrooms_name_unique')) {
    return 'Bu isimde bir derslik zaten var.'
  }
  if (code === '42501' || code === 'PGRST301') return 'Bu işlem için yetkiniz yok.'
  return 'İşlem tamamlanamadı. Lütfen tekrar deneyin.'
}

export async function derslikEkle(
  tenantSlug: string,
  _p: DerslikFormState,
  fd: FormData,
): Promise<DerslikFormState> {
  const parsed = parse(fd)
  if (!parsed.success) return { error: 'Formu kontrol edin.', fieldErrors: fieldErrors(parsed.error) }

  const context = await dersliklerBaglami(tenantSlug)
  const supabase = await createClient()
  const { error } = await supabase.from('classrooms').insert({
    tenant_id: context.tenant.id,
    branch_id: parsed.data.branchId ?? context.membership.branch_id,
    ...ozellikKolonlari(
      context,
      { name: parsed.data.name, capacity: parsed.data.capacity, equipment: parsed.data.equipment },
      { 'academics.room_equipment': ['equipment'] },
    ),
  })
  if (error) return { error: dbErr(error.code, error.message) }
  revalidatePath(`/${tenantSlug}/derslikler`)
  return { success: true }
}

export async function derslikGuncelle(
  tenantSlug: string,
  derslikId: string,
  _p: DerslikFormState,
  fd: FormData,
): Promise<DerslikFormState> {
  const parsed = parse(fd)
  if (!parsed.success) return { error: 'Formu kontrol edin.', fieldErrors: fieldErrors(parsed.error) }

  const context = await dersliklerBaglami(tenantSlug)
  const supabase = await createClient()
  const { error } = await supabase
    .from('classrooms')
    .update(
      ozellikKolonlari(
        context,
        {
          name: parsed.data.name,
          capacity: parsed.data.capacity,
          branch_id: parsed.data.branchId,
          equipment: parsed.data.equipment,
        },
        { 'academics.room_equipment': ['equipment'] },
      ),
    )
    .eq('id', derslikId)
    .eq('tenant_id', context.tenant.id)
  if (error) return { error: dbErr(error.code, error.message) }
  revalidatePath(`/${tenantSlug}/derslikler`)
  return { success: true }
}

export async function derslikPasiflestir(
  tenantSlug: string,
  derslikId: string,
): Promise<DerslikFormState> {
  const context = await dersliklerBaglami(tenantSlug)
  const supabase = await createClient()
  const { error } = await supabase
    .from('classrooms')
    .update({ is_active: false })
    .eq('id', derslikId)
    .eq('tenant_id', context.tenant.id)
  if (error) return { error: dbErr(error.code, error.message) }
  revalidatePath(`/${tenantSlug}/derslikler`)
  return { success: true }
}
