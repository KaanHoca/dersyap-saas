'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { requireModuleContext } from '@/lib/auth/tenant-context'
import { createClient } from '@/lib/supabase/server'

const ATTENDANCE_STATUS = ['present', 'absent', 'late', 'excused'] as const

const markSchema = z.object({
  studentId: z.uuid(),
  status: z.enum(ATTENDANCE_STATUS),
})

/**
 * Bir dersin yoklamasını kaydeder. Tüm öğrencilerin durumları tek işlemde
 * upsert edilir (session_id + student_id tekil). Ders "yoklaması alındı" olarak
 * işaretlenir; ders bitmişse durumu 'completed' yapılır.
 */
export async function yoklamaKaydet(
  tenantSlug: string,
  sessionId: string,
  marksJson: string,
): Promise<{ error?: string; success?: boolean }> {
  const context = await requireModuleContext(tenantSlug, 'scheduling')
  const supabase = await createClient()

  let marks: Array<z.infer<typeof markSchema>>
  try {
    const parsed = z.array(markSchema).max(500).parse(JSON.parse(marksJson))
    marks = parsed
  } catch {
    return { error: 'Yoklama verisi geçersiz.' }
  }

  if (marks.length === 0) {
    return { error: 'İşaretlenecek öğrenci yok.' }
  }

  const { data: session } = await supabase
    .from('sessions')
    .select('id, ends_at, status')
    .eq('id', sessionId)
    .single()

  if (!session) return { error: 'Ders bulunamadı.' }

  const rows = marks.map((m) => ({
    tenant_id: context.tenant.id,
    session_id: sessionId,
    student_id: m.studentId,
    status: m.status,
  }))

  const { error } = await supabase
    .from('attendance')
    .upsert(rows, { onConflict: 'session_id,student_id' })

  if (error) {
    if (error.code === '42501' || error.code === 'PGRST301') return { error: 'Bu işlem için yetkiniz yok.' }
    return { error: 'Yoklama kaydedilemedi. Lütfen tekrar deneyin.' }
  }

  // Ders bittiyse tamamlandı işaretle; her halükârda yoklama zamanını yaz.
  const ended = new Date(session.ends_at) <= new Date()
  await supabase
    .from('sessions')
    .update({
      attendance_taken_at: new Date().toISOString(),
      status: ended && session.status === 'scheduled' ? 'completed' : session.status,
    })
    .eq('id', sessionId)

  revalidatePath(`/${tenantSlug}/yoklama`)
  revalidatePath(`/${tenantSlug}/yoklama/${sessionId}`)
  return { success: true }
}
