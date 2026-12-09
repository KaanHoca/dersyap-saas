'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { hasPermission, isModuleEnabled, requireModuleContext } from '@/lib/auth/tenant-context'
import { hasFeature } from '@/lib/modules/features'
import { istanbulToUtc } from '@/lib/schedule'
import { createClient } from '@/lib/supabase/server'

export type DenemeSonuc = { error?: string; success?: boolean; sessionId?: string }

const uuidOrNull = z.preprocess((v) => (v === '' || v === undefined || v === 'none' ? null : v), z.uuid().nullable())

const schema = z
  .object({
    subjectId: z.uuid({ message: 'Branş seçin.' }),
    teacherId: z.uuid({ message: 'Öğretmen seçin.' }),
    classroomId: uuidOrNull,
    date: z.iso.date({ message: 'Tarih gerekli.' }),
    startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Başlangıç saati gerekli.'),
    endTime: z.string().regex(/^\d{2}:\d{2}$/, 'Bitiş saati gerekli.'),
  })
  .refine((d) => d.endTime > d.startTime, { message: 'Bitiş saati başlangıçtan sonra olmalı.', path: ['endTime'] })

export type DenemeGirdisi = z.input<typeof schema>

export async function denemeDersiOlustur(
  tenantSlug: string,
  leadId: string,
  input: DenemeGirdisi,
): Promise<DenemeSonuc> {
  const parsed = schema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Formu kontrol edin.' }

  const context = await requireModuleContext(tenantSlug, 'crm')
  if (
    !hasFeature(context, 'crm.trial_lesson') ||
    !isModuleEnabled(context, 'scheduling') ||
    !hasPermission(context, 'crm.lead.manage') ||
    !hasPermission(context, 'scheduling.session.manage')
  ) {
    return { error: 'Bu işlem için yetkiniz yok.' }
  }

  const starts = istanbulToUtc(parsed.data.date, parsed.data.startTime)
  const ends = istanbulToUtc(parsed.data.date, parsed.data.endTime)
  if (!starts || !ends) return { error: 'Tarih ve saati kontrol edin.' }

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('create_trial_lesson', {
    p_lead_id: leadId,
    p_subject_id: parsed.data.subjectId,
    p_teacher_id: parsed.data.teacherId,
    p_starts_at: starts.toISOString(),
    p_ends_at: ends.toISOString(),
    p_classroom_id: parsed.data.classroomId ?? undefined,
  })
  if (error) {
    if (error.code === '42501' || error.code === 'PGRST301') return { error: 'Bu işlem için yetkiniz yok.' }
    if (error.code === '23P01') return { error: 'Öğretmen ya da oda bu saatte başka bir derste.' }
    if ((error.code === '22023' || error.code === 'P0001') && error.message) return { error: error.message }
    return { error: 'Deneme dersi oluşturulamadı.' }
  }
  revalidatePath(`/${tenantSlug}/aday`)
  revalidatePath(`/${tenantSlug}/takvim`, 'layout')
  return { success: true, sessionId: data }
}
