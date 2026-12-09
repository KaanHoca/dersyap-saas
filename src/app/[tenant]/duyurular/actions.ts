'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { hasPermission, requireModuleContext } from '@/lib/auth/tenant-context'
import { hasFeature } from '@/lib/modules/features'
import { createClient } from '@/lib/supabase/server'

const schema = z.object({
  title: z.string().trim().min(1, 'Başlık gerekli.').max(200, 'Başlık çok uzun.'),
  body: z.string().trim().min(1, 'Metin gerekli.').max(2000, 'Metin en çok 2000 karakter olabilir.'),
  audience: z.enum(['all_guardians', 'group', 'all_students']),
  channel: z.enum(['sms', 'email', 'whatsapp']),
  classGroupId: z.string().nullable(),
})

export type DuyuruSonuc = { error?: string; success?: boolean; recipientCount?: number }

export async function duyuruGonder(
  tenantSlug: string,
  input: z.input<typeof schema>,
): Promise<DuyuruSonuc> {
  const parsed = schema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Formu kontrol edin.' }
  const d = parsed.data
  if (d.audience === 'group' && !d.classGroupId) return { error: 'Grup seçin.' }

  const context = await requireModuleContext(tenantSlug, 'communication')
  if (!hasPermission(context, 'communication.announcement.manage')) return { error: 'Bu işlem için yetkiniz yok.' }
  if (!hasFeature(context, 'communication.announcements')) return { error: 'Duyurular bu kurumda kapalı.' }
  if (!hasFeature(context, `communication.${d.channel}`)) return { error: 'Bu kanal kullanılamıyor.' }

  const supabase = await createClient()
  const { data: id, error } = await supabase.rpc('send_announcement', {
    p_tenant_id: context.tenant.id,
    p_title: d.title,
    p_body: d.body,
    p_audience: d.audience,
    p_channel: d.channel,
    ...(d.audience === 'group' && d.classGroupId ? { p_class_group_id: d.classGroupId } : {}),
  })
  if (error) {
    if (error.code === '42501' || error.code === 'PGRST301') return { error: 'Bu işlem için yetkiniz yok.' }
    if (error.code === 'P0001' || error.code === '22023') return { error: error.message }
    return { error: 'Duyuru gönderilemedi.' }
  }

  const { data: duyuru } = await supabase.from('announcements').select('recipient_count')
    .eq('id', id).eq('tenant_id', context.tenant.id).maybeSingle()

  revalidatePath(`/${tenantSlug}/duyurular`)
  revalidatePath(`/${tenantSlug}/mesajlar`)
  return { success: true, recipientCount: duyuru?.recipient_count ?? 0 }
}
