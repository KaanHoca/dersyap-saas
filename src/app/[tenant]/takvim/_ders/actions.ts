'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { hasPermission, requireModuleContext } from '@/lib/auth/tenant-context'
import { hasFeature } from '@/lib/modules/features'
import { istanbulToUtc } from '@/lib/schedule'
import { createClient } from '@/lib/supabase/server'

/**
 * Tek bir derse dokunan işlemler: iptal, geri alma, telafi, erteleme, taşıma,
 * tek seferlik ders ekleme, ders notu ve çakışma önizlemesi.
 *
 * Takvim, ders detayı, bireysel ders ve telafi ekranları bu action'ları
 * paylaşır. İş kuralları (geç iptal, telafi hakkı) veritabanı fonksiyonlarında.
 */

export type DersSonuc = { error?: string; success?: boolean; id?: string; lateCancel?: boolean }
export type Cakisma = { kind: string; detail: string }

type DbError = { code?: string; message?: string } | null

function dbHata(error: DbError, fallback: string): string {
  if (!error) return fallback
  if (error.code === '42501' || error.code === 'PGRST301') return 'Bu işlem için yetkiniz yok.'
  if (error.code === '23P01') return 'Öğretmen ya da oda bu saatte başka bir derste.'
  // RPC'lerin kendi Türkçe mesajları (geçersiz veri / iş kuralı).
  if ((error.code === '22023' || error.code === 'P0001') && error.message) return error.message
  console.error(fallback, error)
  return fallback
}

function yenile(tenantSlug: string, extra: string[] = []) {
  revalidatePath(`/${tenantSlug}/takvim`, 'layout')
  revalidatePath(`/${tenantSlug}/yoklama`)
  revalidatePath(`/${tenantSlug}/bireysel`, 'layout')
  for (const p of extra) revalidatePath(p)
}

const uuidOrNull = z.preprocess((v) => (v === '' || v === undefined ? null : v), z.uuid().nullable())

const zamanSchema = z
  .object({
    date: z.iso.date({ message: 'Tarih gerekli.' }),
    startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Başlangıç saati gerekli.'),
    endTime: z.string().regex(/^\d{2}:\d{2}$/, 'Bitiş saati gerekli.'),
    teacherId: uuidOrNull,
    classroomId: uuidOrNull,
  })
  .refine((d) => d.endTime > d.startTime, { message: 'Bitiş saati başlangıçtan sonra olmalı.', path: ['endTime'] })

export type DersZamani = z.input<typeof zamanSchema>

function zamaniCoz(input: DersZamani): { error: string } | { startsAt: string; endsAt: string; teacherId: string | null; classroomId: string | null } {
  const parsed = zamanSchema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Tarih ve saati kontrol edin.' }
  const starts = istanbulToUtc(parsed.data.date, parsed.data.startTime)
  const ends = istanbulToUtc(parsed.data.date, parsed.data.endTime)
  if (!starts || !ends) return { error: 'Tarih ve saati kontrol edin.' }
  return {
    startsAt: starts.toISOString(),
    endsAt: ends.toISOString(),
    teacherId: parsed.data.teacherId,
    classroomId: parsed.data.classroomId,
  }
}

async function yonetimBaglami(tenantSlug: string) {
  const context = await requireModuleContext(tenantSlug, 'scheduling')
  if (!hasPermission(context, 'scheduling.session.manage')) return null
  return context
}

// --- Çakışma önizlemesi -------------------------------------------------------

export async function cakismaKontrol(
  tenantSlug: string,
  input: DersZamani & { classGroupId?: string | null; studentIds?: string[]; excludeSessionId?: string | null },
): Promise<{ error?: string; conflicts?: Cakisma[] }> {
  const context = await requireModuleContext(tenantSlug, 'scheduling')
  const z1 = zamaniCoz(input)
  if ('error' in z1) return { error: z1.error }

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('check_session_conflicts', {
    p_tenant_id: context.tenant.id,
    p_starts_at: z1.startsAt,
    p_ends_at: z1.endsAt,
    p_teacher_id: z1.teacherId ?? undefined,
    p_classroom_id: z1.classroomId ?? undefined,
    p_class_group_id: input.classGroupId ?? undefined,
    p_student_ids: input.studentIds?.length ? input.studentIds : undefined,
    p_exclude_session_id: input.excludeSessionId ?? undefined,
  })
  if (error) return { error: dbHata(error, 'Çakışma kontrolü yapılamadı.') }
  // Müsaitlik denetimi yalnız özellik açıkken anlamlı.
  const availability = hasFeature(context, 'hr.availability')
  return { conflicts: (data ?? []).filter((c) => availability || c.kind !== 'availability') }
}

// --- İptal / geri alma --------------------------------------------------------

const PARTIES = ['student', 'teacher', 'institution'] as const

export async function dersIptal(
  tenantSlug: string,
  sessionId: string,
  party: string,
  reason: string,
): Promise<DersSonuc> {
  const context = await yonetimBaglami(tenantSlug)
  if (!context) return { error: 'Bu işlem için yetkiniz yok.' }
  // İptal kaydı özelliği kapalıysa taraf tutulmaz; kurum iptali sayılır (geç iptal yok).
  const p = hasFeature(context, 'scheduling.cancellation') && (PARTIES as readonly string[]).includes(party)
    ? party
    : 'institution'

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('cancel_session', {
    p_session_id: sessionId,
    p_party: p,
    p_reason: reason.trim().slice(0, 300) || undefined,
  })
  if (error) return { error: dbHata(error, 'Ders iptal edilemedi.') }
  yenile(tenantSlug, [`/${tenantSlug}/takvim/${sessionId}`])
  return { success: true, lateCancel: Boolean((data as { is_late_cancel?: boolean } | null)?.is_late_cancel) }
}

export async function dersGeriAl(tenantSlug: string, sessionId: string): Promise<DersSonuc> {
  const context = await yonetimBaglami(tenantSlug)
  if (!context) return { error: 'Bu işlem için yetkiniz yok.' }
  const supabase = await createClient()
  const { error } = await supabase.rpc('restore_session', { p_session_id: sessionId })
  if (error) return { error: dbHata(error, 'Ders geri alınamadı.') }
  yenile(tenantSlug, [`/${tenantSlug}/takvim/${sessionId}`])
  return { success: true }
}

// --- Telafi ve erteleme -------------------------------------------------------

export async function telafiPlanla(tenantSlug: string, sessionId: string, input: DersZamani): Promise<DersSonuc> {
  const context = await yonetimBaglami(tenantSlug)
  if (!context) return { error: 'Bu işlem için yetkiniz yok.' }
  if (!hasFeature(context, 'scheduling.makeup')) return { error: 'Telafi özelliği bu kurumda kapalı.' }
  const z1 = zamaniCoz(input)
  if ('error' in z1) return { error: z1.error }

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('create_makeup_session', {
    p_session_id: sessionId,
    p_starts_at: z1.startsAt,
    p_ends_at: z1.endsAt,
    p_teacher_id: z1.teacherId ?? undefined,
    p_classroom_id: z1.classroomId ?? undefined,
  })
  if (error) return { error: dbHata(error, 'Telafi dersi planlanamadı.') }
  yenile(tenantSlug, [`/${tenantSlug}/takvim/${sessionId}`])
  return { success: true, id: (data as { id: string } | null)?.id }
}

export async function dersErtele(
  tenantSlug: string,
  sessionId: string,
  party: string,
  input: DersZamani,
  reason: string,
): Promise<DersSonuc> {
  const context = await yonetimBaglami(tenantSlug)
  if (!context) return { error: 'Bu işlem için yetkiniz yok.' }
  if (!hasFeature(context, 'scheduling.makeup')) return { error: 'Erteleme özelliği bu kurumda kapalı.' }
  const z1 = zamaniCoz(input)
  if ('error' in z1) return { error: z1.error }
  const p = (PARTIES as readonly string[]).includes(party) ? party : 'institution'

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('postpone_session', {
    p_session_id: sessionId,
    p_party: p,
    p_starts_at: z1.startsAt,
    p_ends_at: z1.endsAt,
    p_teacher_id: z1.teacherId ?? undefined,
    p_classroom_id: z1.classroomId ?? undefined,
    p_reason: reason.trim().slice(0, 300) || undefined,
  })
  if (error) return { error: dbHata(error, 'Ders ertelenemedi.') }
  yenile(tenantSlug, [`/${tenantSlug}/takvim/${sessionId}`])
  return { success: true, id: (data as { id: string } | null)?.id }
}

// --- Taşıma ve ek ders --------------------------------------------------------

/** Planlı dersin saatini, öğretmenini ya da odasını değiştirir. */
export async function dersTasi(tenantSlug: string, sessionId: string, input: DersZamani): Promise<DersSonuc> {
  const context = await yonetimBaglami(tenantSlug)
  if (!context) return { error: 'Bu işlem için yetkiniz yok.' }
  const z1 = zamaniCoz(input)
  if ('error' in z1) return { error: z1.error }

  const supabase = await createClient()
  const row: { starts_at: string; ends_at: string; teacher_id?: string | null; classroom_id?: string | null } = {
    starts_at: z1.startsAt,
    ends_at: z1.endsAt,
  }
  // Kapalı özelliğin alanı formda yok; mevcut değer korunur.
  if (hasFeature(context, 'academics.teacher_assignment')) row.teacher_id = z1.teacherId
  if (hasFeature(context, 'academics.classrooms')) row.classroom_id = z1.classroomId

  const { data, error } = await supabase
    .from('sessions')
    .update(row)
    .eq('id', sessionId)
    .eq('tenant_id', context.tenant.id)
    .eq('status', 'scheduled')
    .select('id')
  if (error) return { error: dbHata(error, 'Ders taşınamadı.') }
  if (!data?.length) return { error: 'Yalnızca planlı ders taşınabilir.' }
  yenile(tenantSlug, [`/${tenantSlug}/takvim/${sessionId}`])
  return { success: true }
}

/** Gruba/bireysel derse tek seferlik ders ekler (kurala bağlı değil). */
export async function dersEkle(
  tenantSlug: string,
  classGroupId: string,
  input: DersZamani,
  topic: string,
): Promise<DersSonuc> {
  const context = await yonetimBaglami(tenantSlug)
  if (!context) return { error: 'Bu işlem için yetkiniz yok.' }
  const z1 = zamaniCoz(input)
  if ('error' in z1) return { error: z1.error }

  const supabase = await createClient()
  const { data: group } = await supabase
    .from('class_groups')
    .select('id, branch_id, primary_teacher_id, classroom_id')
    .eq('id', classGroupId)
    .eq('tenant_id', context.tenant.id)
    .is('deleted_at', null)
    .maybeSingle()
  if (!group) return { error: 'Grup bulunamadı.' }

  const { data, error } = await supabase
    .from('sessions')
    .insert({
      tenant_id: context.tenant.id,
      class_group_id: group.id,
      branch_id: group.branch_id,
      teacher_id: hasFeature(context, 'academics.teacher_assignment')
        ? (z1.teacherId ?? group.primary_teacher_id)
        : group.primary_teacher_id,
      classroom_id: hasFeature(context, 'academics.classrooms')
        ? (z1.classroomId ?? group.classroom_id)
        : group.classroom_id,
      starts_at: z1.startsAt,
      ends_at: z1.endsAt,
      topic: topic.trim().slice(0, 200) || null,
    })
    .select('id')
    .single()
  if (error) return { error: dbHata(error, 'Ders eklenemedi.') }
  yenile(tenantSlug, [`/${tenantSlug}/gruplar/${classGroupId}`])
  return { success: true, id: data.id }
}

// --- Ders notu ----------------------------------------------------------------

/**
 * Derste çalışılan konu ve sonraki derse not. Öğretmen yalnız kendi dersine
 * yazabilir (RLS: sessions_update_own_teacher); yönetici her derse.
 */
export async function dersNotuKaydet(
  tenantSlug: string,
  sessionId: string,
  topic: string,
  notes: string,
): Promise<DersSonuc> {
  const context = await requireModuleContext(tenantSlug, 'scheduling')
  if (!hasFeature(context, 'scheduling.lesson_notes')) return { error: 'Ders notu özelliği bu kurumda kapalı.' }
  if (!hasPermission(context, 'scheduling.session.manage') && !hasPermission(context, 'scheduling.attendance.record')) {
    return { error: 'Bu işlem için yetkiniz yok.' }
  }
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('sessions')
    .update({ topic: topic.trim().slice(0, 200) || null, notes: notes.trim().slice(0, 2000) || null })
    .eq('id', sessionId)
    .eq('tenant_id', context.tenant.id)
    .select('id')
  if (error) return { error: dbHata(error, 'Not kaydedilemedi.') }
  if (!data?.length) return { error: 'Bu derse not yazma yetkiniz yok.' }
  revalidatePath(`/${tenantSlug}/takvim/${sessionId}`)
  revalidatePath(`/${tenantSlug}/yoklama/${sessionId}`)
  return { success: true }
}
