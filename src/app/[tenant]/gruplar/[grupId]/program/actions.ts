'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { requireModuleContext } from '@/lib/auth/tenant-context'
import { hasFeature } from '@/lib/modules/features'
import { createClient } from '@/lib/supabase/server'
import { istanbulDateKey } from '@/lib/schedule'

export type SeriFormState = {
  error?: string
  fieldErrors?: Record<string, string>
  success?: boolean
}

const bosNull = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? null : v)

const schema = z
  .object({
    dayOfWeek: z.coerce.number().int().min(1).max(7),
    startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Başlangıç saati gerekli.'),
    endTime: z.string().regex(/^\d{2}:\d{2}$/, 'Bitiş saati gerekli.'),
    teacherId: z.preprocess(bosNull, z.uuid().nullable()),
    classroomId: z.preprocess(bosNull, z.uuid().nullable()),
  })
  .refine((d) => d.endTime > d.startTime, {
    message: 'Bitiş saati başlangıçtan sonra olmalı.',
    path: ['endTime'],
  })

function parse(fd: FormData) {
  return schema.safeParse({
    dayOfWeek: fd.get('dayOfWeek'),
    startTime: fd.get('startTime'),
    endTime: fd.get('endTime'),
    teacherId: fd.get('teacherId'),
    classroomId: fd.get('classroomId'),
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

/** Haftalık ders kuralı ekler (session_series). valid_from = grubun başlangıcı. */
export async function seriEkle(
  tenantSlug: string,
  grupId: string,
  _p: SeriFormState,
  fd: FormData,
): Promise<SeriFormState> {
  const parsed = parse(fd)
  if (!parsed.success) return { error: 'Formu kontrol edin.', fieldErrors: fieldErrors(parsed.error) }

  const context = await requireModuleContext(tenantSlug, 'scheduling')
  const supabase = await createClient()

  const { data: group } = await supabase
    .from('class_groups')
    .select('start_date, branch_id')
    .eq('id', grupId)
    .single()

  const { error } = await supabase.from('session_series').insert({
    tenant_id: context.tenant.id,
    class_group_id: grupId,
    day_of_week: parsed.data.dayOfWeek,
    start_time: parsed.data.startTime,
    end_time: parsed.data.endTime,
    // Kapalı özelliğin alanı formda yok; grubun varsayılanı kullanılır.
    teacher_id: hasFeature(context, 'academics.teacher_assignment') ? parsed.data.teacherId : null,
    classroom_id: hasFeature(context, 'academics.classrooms') ? parsed.data.classroomId : null,
    valid_from: group?.start_date ?? new Date().toISOString().slice(0, 10),
  })

  if (error) {
    if (error.code === '42501' || error.code === 'PGRST301') return { error: 'Bu işlem için yetkiniz yok.' }
    return { error: 'Kural eklenemedi. Lütfen tekrar deneyin.' }
  }

  revalidatePath(`/${tenantSlug}/gruplar/${grupId}/program`)
  return { success: true }
}

export async function seriSil(
  tenantSlug: string,
  grupId: string,
  seriId: string,
): Promise<{ error?: string; success?: boolean }> {
  const context = await requireModuleContext(tenantSlug, 'scheduling')
  const supabase = await createClient()
  const { data: seri } = await supabase
    .from('session_series')
    .select('id')
    .eq('id', seriId)
    .eq('class_group_id', grupId)
    .eq('tenant_id', context.tenant.id)
    .maybeSingle()
  if (!seri) return { error: 'Kural bulunamadı.' }
  // Kural bugünden itibaren biter; üretilmiş gelecekteki planlı dersleri de kalkar.
  const { error } = await supabase.rpc('end_session_series', {
    p_series_id: seriId,
    p_from: istanbulDateKey(new Date()),
  })
  if (error) return { error: 'Kural kaldırılamadı.' }
  revalidatePath(`/${tenantSlug}/takvim`)
  revalidatePath(`/${tenantSlug}/gruplar/${grupId}/program`)
  return { success: true }
}

/**
 * Grubun tekrar kurallarından ders oturumlarını üretir. Veritabanındaki
 * generate_sessions_for_group fonksiyonu tatilleri atlar, derslik/öğretmen
 * çakışmalarını sayar. Üretilen/atlanan/çakışan sayısını döner.
 */
export async function dersUret(
  tenantSlug: string,
  grupId: string,
): Promise<{ error?: string; created?: number; holidays?: number; conflicts?: number; conflictDates?: string[] }> {
  await requireModuleContext(tenantSlug, 'scheduling')
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('generate_sessions_for_group', {
    p_class_group_id: grupId,
  })

  if (error) {
    // Ham Postgres mesajı arayüze sızmasın.
    console.error('Dersler üretilemedi:', error.message)
    if (error.code === '42501') return { error: 'Bu işlem için yetkiniz yok.' }
    return { error: 'Dersler üretilemedi. Lütfen tekrar deneyin.' }
  }

  const result = (data ?? [])[0]

  revalidatePath(`/${tenantSlug}/gruplar/${grupId}/program`)
  revalidatePath(`/${tenantSlug}/takvim`)
  return {
    created: result?.created ?? 0,
    holidays: result?.holidays ?? 0,
    conflicts: result?.conflicts ?? 0,
    conflictDates: result?.conflict_dates ?? [],
  }
}
