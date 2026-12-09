'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { hasPermission, isModuleEnabled, requireModuleContext } from '@/lib/auth/tenant-context'
import { hasFeature } from '@/lib/modules/features'
import { createClient } from '@/lib/supabase/server'
import { istanbulToUtc } from '@/lib/schedule'

export type EtkinlikFormState = {
  error?: string
  fieldErrors?: Record<string, string>
  /** Oda çakışması uyarısı: kullanıcı "Yine de kaydet" derse force=1 ile tekrar gelir. */
  conflicts?: string[]
  success?: boolean
}

export type SahneFormState = {
  error?: string
  fieldErrors?: Record<string, string>
  success?: boolean
}

type Sonuc = { error?: string; success?: boolean }

const emptyNull = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? null : v)
const YETKI_YOK = 'Bu işlem için yetkiniz yok.'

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

const etkinlikSchema = z.object({
  title: z.string().trim().min(1, 'Başlık gerekli.').max(200),
  eventType: z.enum(['concert', 'recital', 'workshop', 'exam_day', 'other'], { message: 'Tür seçin.' }),
  date: z.iso.date({ message: 'Tarih gerekli.' }),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Başlangıç saati gerekli.'),
  endTime: z.preprocess(emptyNull, z.string().regex(/^\d{2}:\d{2}$/, 'Bitiş saati geçersiz.').nullable()),
  location: z.preprocess(emptyNull, z.string().trim().max(200).nullable()),
  classroomId: z.preprocess(emptyNull, z.uuid().nullable()),
  description: z.preprocess(emptyNull, z.string().trim().max(2000).nullable()),
})

export async function etkinlikKaydet(
  tenantSlug: string,
  etkinlikId: string | null,
  _p: EtkinlikFormState,
  fd: FormData,
): Promise<EtkinlikFormState> {
  const parsed = etkinlikSchema.safeParse({
    title: fd.get('title'),
    eventType: fd.get('eventType'),
    date: fd.get('date'),
    startTime: fd.get('startTime'),
    endTime: fd.get('endTime'),
    location: fd.get('location'),
    classroomId: fd.get('classroomId'),
    description: fd.get('description'),
  })
  if (!parsed.success) return { error: 'Formu kontrol edin.', fieldErrors: fieldErrors(parsed.error) }
  const d = parsed.data

  const starts = istanbulToUtc(d.date, d.startTime)
  if (!starts) return { error: 'Formu kontrol edin.', fieldErrors: { startTime: 'Başlangıç saati geçersiz.' } }
  let ends: Date | null = null
  if (d.endTime) {
    ends = istanbulToUtc(d.date, d.endTime)
    if (!ends || ends <= starts) {
      return { error: 'Formu kontrol edin.', fieldErrors: { endTime: 'Bitiş saati başlangıçtan sonra olmalı.' } }
    }
  }

  const context = await requireModuleContext(tenantSlug, 'events')
  if (!hasPermission(context, 'events.event.manage')) return { error: YETKI_YOK }
  const supabase = await createClient()

  // Oda çakışması: engellemez, yalnızca uyarır.
  if (d.classroomId && fd.get('force') !== '1') {
    const kontrolBitis = ends ?? new Date(starts.getTime() + 60 * 60000)
    const { data: cakisma } = await supabase.rpc('check_session_conflicts', {
      p_tenant_id: context.tenant.id,
      p_classroom_id: d.classroomId,
      p_starts_at: starts.toISOString(),
      p_ends_at: kontrolBitis.toISOString(),
    })
    if (cakisma && cakisma.length > 0) {
      return { conflicts: cakisma.map((c) => c.detail) }
    }
  }

  const row = {
    title: d.title,
    event_type: d.eventType,
    starts_at: starts.toISOString(),
    ends_at: ends ? ends.toISOString() : null,
    location: d.location,
    classroom_id: d.classroomId,
    description: d.description,
  }

  if (etkinlikId) {
    const { error } = await supabase.from('events').update(row)
      .eq('id', etkinlikId).eq('tenant_id', context.tenant.id)
    if (error) return { error: yetkisizMi(error.code) ? YETKI_YOK : 'Etkinlik güncellenemedi.' }
  } else {
    const { error } = await supabase.from('events').insert({
      tenant_id: context.tenant.id,
      branch_id: context.membership.branch_id,
      ...row,
    })
    if (error) return { error: yetkisizMi(error.code) ? YETKI_YOK : 'Etkinlik eklenemedi.' }
  }
  revalidatePath(`/${tenantSlug}/etkinlikler`)
  return { success: true }
}

export async function etkinlikSil(tenantSlug: string, etkinlikId: string): Promise<Sonuc> {
  const context = await requireModuleContext(tenantSlug, 'events')
  if (!hasPermission(context, 'events.event.manage')) return { error: YETKI_YOK }
  const supabase = await createClient()
  const { error } = await supabase.from('events').update({ deleted_at: new Date().toISOString() })
    .eq('id', etkinlikId).eq('tenant_id', context.tenant.id)
  if (error) return { error: yetkisizMi(error.code) ? YETKI_YOK : 'Etkinlik silinemedi.' }
  revalidatePath(`/${tenantSlug}/etkinlikler`)
  return { success: true }
}

export async function etkinlikDurumu(
  tenantSlug: string,
  etkinlikId: string,
  durum: 'planned' | 'completed' | 'cancelled',
): Promise<Sonuc> {
  if (!['planned', 'completed', 'cancelled'].includes(durum)) return { error: 'Durum geçersiz.' }
  const context = await requireModuleContext(tenantSlug, 'events')
  if (!hasPermission(context, 'events.event.manage')) return { error: YETKI_YOK }
  const supabase = await createClient()
  const { error } = await supabase.from('events').update({ status: durum })
    .eq('id', etkinlikId).eq('tenant_id', context.tenant.id)
  if (error) return { error: yetkisizMi(error.code) ? YETKI_YOK : 'Durum değiştirilemedi.' }
  revalidatePath(`/${tenantSlug}/etkinlikler`)
  return { success: true }
}

// --- Sahne programı ---------------------------------------------------------

const sahneSchema = z.object({
  studentId: z.uuid({ message: 'Öğrenci seçin.' }),
  pieceId: z.preprocess(emptyNull, z.uuid().nullable()),
  pieceTitle: z.preprocess(emptyNull, z.string().trim().max(200).nullable()),
  accompanist: z.preprocess(emptyNull, z.string().trim().max(160).nullable()),
  notes: z.preprocess(emptyNull, z.string().trim().max(1000).nullable()),
})

async function sahneBaglami(tenantSlug: string) {
  const context = await requireModuleContext(tenantSlug, 'events')
  if (!hasPermission(context, 'events.event.manage') || !hasFeature(context, 'events.performers')) return null
  return context
}

export async function sahneKaydet(
  tenantSlug: string,
  etkinlikId: string,
  katilimciId: string | null,
  _p: SahneFormState,
  fd: FormData,
): Promise<SahneFormState> {
  const parsed = sahneSchema.safeParse({
    studentId: fd.get('studentId'),
    pieceId: fd.get('pieceId'),
    pieceTitle: fd.get('pieceTitle'),
    accompanist: fd.get('accompanist'),
    notes: fd.get('notes'),
  })
  if (!parsed.success) return { error: 'Formu kontrol edin.', fieldErrors: fieldErrors(parsed.error) }
  const d = parsed.data

  const context = await sahneBaglami(tenantSlug)
  if (!context) return { error: YETKI_YOK }
  // Eser kataloğu yalnızca gelişim modülü açıkken kullanılabilir.
  const pieceId = isModuleEnabled(context, 'music_progress') ? d.pieceId : null
  const row = {
    student_id: d.studentId,
    piece_id: pieceId,
    piece_title: pieceId ? null : d.pieceTitle,
    accompanist: d.accompanist,
    notes: d.notes,
  }
  const supabase = await createClient()

  if (katilimciId) {
    const { error } = await supabase.from('event_performers').update(row)
      .eq('id', katilimciId).eq('event_id', etkinlikId).eq('tenant_id', context.tenant.id)
    if (error) return { error: yetkisizMi(error.code) ? YETKI_YOK : 'Katılımcı güncellenemedi.' }
  } else {
    const { data: son } = await supabase.from('event_performers').select('sort_order')
      .eq('event_id', etkinlikId).eq('tenant_id', context.tenant.id)
      .order('sort_order', { ascending: false }).limit(1)
    const { error } = await supabase.from('event_performers').insert({
      tenant_id: context.tenant.id,
      event_id: etkinlikId,
      sort_order: (son?.[0]?.sort_order ?? -1) + 1,
      ...row,
    })
    if (error) return { error: yetkisizMi(error.code) ? YETKI_YOK : 'Katılımcı eklenemedi.' }
  }
  revalidatePath(`/${tenantSlug}/etkinlikler`)
  return { success: true }
}

export async function sahneSil(tenantSlug: string, etkinlikId: string, katilimciId: string): Promise<Sonuc> {
  const context = await sahneBaglami(tenantSlug)
  if (!context) return { error: YETKI_YOK }
  const supabase = await createClient()
  const { error } = await supabase.from('event_performers').delete()
    .eq('id', katilimciId).eq('event_id', etkinlikId).eq('tenant_id', context.tenant.id)
  if (error) return { error: yetkisizMi(error.code) ? YETKI_YOK : 'Katılımcı silinemedi.' }
  revalidatePath(`/${tenantSlug}/etkinlikler`)
  return { success: true }
}

/** Sıradaki katılımcıyı bir yukarı/aşağı taşır; sıra numaraları baştan yazılır. */
export async function sahneTasi(
  tenantSlug: string,
  etkinlikId: string,
  katilimciId: string,
  yon: 'up' | 'down',
): Promise<Sonuc> {
  const context = await sahneBaglami(tenantSlug)
  if (!context) return { error: YETKI_YOK }
  const supabase = await createClient()
  const { data, error } = await supabase.from('event_performers').select('id, sort_order')
    .eq('event_id', etkinlikId).eq('tenant_id', context.tenant.id)
    .order('sort_order').order('created_at')
  if (error) return { error: yetkisizMi(error.code) ? YETKI_YOK : 'Sıra değiştirilemedi.' }
  const liste = data ?? []
  const i = liste.findIndex((p) => p.id === katilimciId)
  const j = yon === 'up' ? i - 1 : i + 1
  if (i < 0 || j < 0 || j >= liste.length) return { success: true }
  const yeni = [...liste]
  ;[yeni[i], yeni[j]] = [yeni[j]!, yeni[i]!]
  const sonuclar = await Promise.all(
    yeni.map((p, idx) =>
      p.sort_order === idx
        ? Promise.resolve({ error: null })
        : supabase.from('event_performers').update({ sort_order: idx })
            .eq('id', p.id).eq('tenant_id', context.tenant.id),
    ),
  )
  if (sonuclar.some((r) => r.error)) return { error: 'Sıra değiştirilemedi.' }
  revalidatePath(`/${tenantSlug}/etkinlikler`)
  return { success: true }
}
