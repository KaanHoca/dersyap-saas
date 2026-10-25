'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { hasPermission, requireModuleContext } from '@/lib/auth/tenant-context'
import type { TenantContext } from '@/lib/auth/types'
import { normalizePhone } from '@/lib/format'
import { ozellikKolonlari } from '@/lib/modules/features'
import { createClient } from '@/lib/supabase/server'

export type ServisFormState = {
  error?: string
  fieldErrors?: Record<string, string>
  success?: boolean
}

const emptyNull = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? null : v)
const noneNull = (v: unknown) => (typeof v === 'string' && (v.trim() === '' || v === 'none') ? null : v)

function fieldErrors(e: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {}
  for (const i of e.issues) {
    const f = i.path[0]
    if (typeof f === 'string' && !out[f]) out[f] = i.message
  }
  return out
}

/** Her aksiyon buradan geçer: modül kapısı (requireModuleContext) + yetki. */
async function guard(tenantSlug: string) {
  const context = await requireModuleContext(tenantSlug, 'transport')
  if (!hasPermission(context, 'transport.route.manage')) return { context, denied: true as const }
  return { context, denied: false as const }
}

/* ---- Araçlar ---- */
const vehicleSchema = z.object({
  plate: z.string().trim().min(2, 'Plaka gerekli.').max(20),
  driverName: z.preprocess(emptyNull, z.string().trim().max(120).nullable()),
  driverPhone: z.preprocess(emptyNull, z.string().trim().max(20).nullable()),
  capacity: z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? null : v), z.coerce.number().int().min(1).max(200).nullable()),
  notes: z.preprocess(emptyNull, z.string().trim().max(1000).nullable()),
})

/** Şoför bilgisi kapalıyken driver_* kolonları yazılmaz; gizli veri korunur. */
function vehicleRow(context: TenantContext, d: z.infer<typeof vehicleSchema>) {
  return ozellikKolonlari(context, {
    plate: d.plate,
    driver_name: d.driverName,
    driver_phone: normalizePhone(d.driverPhone),
    capacity: d.capacity,
    notes: d.notes,
  }, {
    'transport.driver_info': ['driver_name', 'driver_phone'],
  })
}

export async function aracEkle(tenantSlug: string, _p: ServisFormState, fd: FormData): Promise<ServisFormState> {
  const parsed = vehicleSchema.safeParse({
    plate: fd.get('plate'), driverName: fd.get('driverName'), driverPhone: fd.get('driverPhone'),
    capacity: fd.get('capacity'), notes: fd.get('notes'),
  })
  if (!parsed.success) return { error: 'Formu kontrol edin.', fieldErrors: fieldErrors(parsed.error) }
  const { context, denied } = await guard(tenantSlug)
  if (denied) return { error: 'Bu işlem için yetkiniz yok.' }
  const supabase = await createClient()
  const { error } = await supabase.from('transport_vehicles').insert({
    tenant_id: context.tenant.id, branch_id: context.membership.branch_id, ...vehicleRow(context, parsed.data),
  })
  if (error) return { error: 'Araç eklenemedi.' }
  revalidatePath(`/${tenantSlug}/servisler`)
  return { success: true }
}

export async function aracGuncelle(tenantSlug: string, aracId: string, _p: ServisFormState, fd: FormData): Promise<ServisFormState> {
  const parsed = vehicleSchema.safeParse({
    plate: fd.get('plate'), driverName: fd.get('driverName'), driverPhone: fd.get('driverPhone'),
    capacity: fd.get('capacity'), notes: fd.get('notes'),
  })
  if (!parsed.success) return { error: 'Formu kontrol edin.', fieldErrors: fieldErrors(parsed.error) }
  const { context, denied } = await guard(tenantSlug)
  if (denied) return { error: 'Bu işlem için yetkiniz yok.' }
  const supabase = await createClient()
  const { error } = await supabase.from('transport_vehicles').update(vehicleRow(context, parsed.data))
    .eq('id', aracId).eq('tenant_id', context.tenant.id)
  if (error) return { error: 'Araç güncellenemedi.' }
  revalidatePath(`/${tenantSlug}/servisler`)
  return { success: true }
}

export async function aracSil(tenantSlug: string, aracId: string): Promise<{ error?: string; success?: boolean }> {
  const { context, denied } = await guard(tenantSlug)
  if (denied) return { error: 'Bu işlem için yetkiniz yok.' }
  const supabase = await createClient()
  const { error } = await supabase.from('transport_vehicles').update({ deleted_at: new Date().toISOString() })
    .eq('id', aracId).eq('tenant_id', context.tenant.id)
  if (error) return { error: 'Araç silinemedi.' }
  revalidatePath(`/${tenantSlug}/servisler`)
  return { success: true }
}

/* ---- Güzergahlar ---- */
const routeSchema = z.object({
  name: z.string().trim().min(2, 'Güzergah adı gerekli.').max(120),
  vehicleId: z.preprocess(noneNull, z.uuid().nullable()),
  direction: z.enum(['pickup', 'dropoff', 'both']),
  description: z.preprocess(emptyNull, z.string().trim().max(1000).nullable()),
})

function routeRow(d: z.infer<typeof routeSchema>) {
  return { name: d.name, vehicle_id: d.vehicleId, direction: d.direction, description: d.description }
}

export async function guzergahEkle(tenantSlug: string, _p: ServisFormState, fd: FormData): Promise<ServisFormState> {
  const parsed = routeSchema.safeParse({
    name: fd.get('name'), vehicleId: fd.get('vehicleId'), direction: fd.get('direction') ?? 'both', description: fd.get('description'),
  })
  if (!parsed.success) return { error: 'Formu kontrol edin.', fieldErrors: fieldErrors(parsed.error) }
  const { context, denied } = await guard(tenantSlug)
  if (denied) return { error: 'Bu işlem için yetkiniz yok.' }
  const supabase = await createClient()
  const { error } = await supabase.from('transport_routes').insert({
    tenant_id: context.tenant.id, branch_id: context.membership.branch_id, ...routeRow(parsed.data),
  })
  if (error) return { error: 'Güzergah eklenemedi.' }
  revalidatePath(`/${tenantSlug}/servisler`)
  return { success: true }
}

export async function guzergahGuncelle(tenantSlug: string, rotaId: string, _p: ServisFormState, fd: FormData): Promise<ServisFormState> {
  const parsed = routeSchema.safeParse({
    name: fd.get('name'), vehicleId: fd.get('vehicleId'), direction: fd.get('direction') ?? 'both', description: fd.get('description'),
  })
  if (!parsed.success) return { error: 'Formu kontrol edin.', fieldErrors: fieldErrors(parsed.error) }
  const { context, denied } = await guard(tenantSlug)
  if (denied) return { error: 'Bu işlem için yetkiniz yok.' }
  const supabase = await createClient()
  const { error } = await supabase.from('transport_routes').update(routeRow(parsed.data))
    .eq('id', rotaId).eq('tenant_id', context.tenant.id)
  if (error) return { error: 'Güzergah güncellenemedi.' }
  revalidatePath(`/${tenantSlug}/servisler`)
  revalidatePath(`/${tenantSlug}/servisler/${rotaId}`)
  return { success: true }
}

export async function guzergahSil(tenantSlug: string, rotaId: string): Promise<{ error?: string; success?: boolean }> {
  const { context, denied } = await guard(tenantSlug)
  if (denied) return { error: 'Bu işlem için yetkiniz yok.' }
  const supabase = await createClient()
  const { error } = await supabase.from('transport_routes').update({ deleted_at: new Date().toISOString() })
    .eq('id', rotaId).eq('tenant_id', context.tenant.id)
  if (error) return { error: 'Güzergah silinemedi.' }
  revalidatePath(`/${tenantSlug}/servisler`)
  return { success: true }
}

/* ---- Öğrenci atama ---- */
const assignSchema = z.object({
  rotaId: z.uuid(),
  studentId: z.uuid({ message: 'Öğrenci seçin.' }),
  stopName: z.preprocess(emptyNull, z.string().trim().max(120).nullable()),
  pickupTime: z.preprocess(emptyNull, z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Saat geçersiz.').nullable()),
})

export async function ogrenciAta(
  tenantSlug: string, rotaId: string, studentId: string, stopName: string | null, pickupTime: string | null,
): Promise<{ error?: string; success?: boolean }> {
  const parsed = assignSchema.safeParse({ rotaId, studentId, stopName, pickupTime })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Formu kontrol edin.' }
  const { context, denied } = await guard(tenantSlug)
  if (denied) return { error: 'Bu işlem için yetkiniz yok.' }
  const supabase = await createClient()
  const d = parsed.data
  // Biniş noktası/saati kapalıyken bu kolonlar yazılmaz.
  const { error } = await supabase.from('transport_route_students').insert({
    tenant_id: context.tenant.id, route_id: d.rotaId, student_id: d.studentId,
    ...ozellikKolonlari(context, { stop_name: d.stopName, pickup_time: d.pickupTime }, {
      'transport.pickup_details': ['stop_name', 'pickup_time'],
    }),
  })
  if (error) {
    if (error.code === '23505') return { error: 'Bu öğrenci güzergaha zaten ekli.' }
    return { error: 'Öğrenci atanamadı.' }
  }
  revalidatePath(`/${tenantSlug}/servisler/${rotaId}`)
  return { success: true }
}

export async function ogrenciCikar(tenantSlug: string, rotaId: string, kayitId: string): Promise<{ error?: string; success?: boolean }> {
  const { context, denied } = await guard(tenantSlug)
  if (denied) return { error: 'Bu işlem için yetkiniz yok.' }
  const supabase = await createClient()
  const { error } = await supabase.from('transport_route_students').delete()
    .eq('id', kayitId).eq('tenant_id', context.tenant.id)
  if (error) return { error: 'Öğrenci çıkarılamadı.' }
  revalidatePath(`/${tenantSlug}/servisler/${rotaId}`)
  return { success: true }
}
