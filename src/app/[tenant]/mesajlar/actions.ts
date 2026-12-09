'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { hasPermission, requireModuleContext } from '@/lib/auth/tenant-context'
import { kuyruguIsle } from '@/lib/messaging/kuyruk'
import { createClient } from '@/lib/supabase/server'

export type MesajSonuc = { error?: string; success?: boolean }

const id = z.uuid()

async function guncelle(
  tenantSlug: string,
  mesajId: string,
  yeni: { status: 'queued' | 'sent' | 'cancelled'; sent_at?: string | null },
  oncekiDurumlar: string[],
  hataMetni: string,
): Promise<MesajSonuc> {
  if (!id.safeParse(mesajId).success) return { error: hataMetni }
  const context = await requireModuleContext(tenantSlug, 'communication')
  if (!hasPermission(context, 'communication.message.send')) return { error: 'Bu işlem için yetkiniz yok.' }
  const supabase = await createClient()
  const { data, error } = await supabase.from('messages').update(yeni)
    .eq('id', mesajId).eq('tenant_id', context.tenant.id).in('status', oncekiDurumlar).select('id')
  if (error) {
    if (error.code === '42501' || error.code === 'PGRST301') return { error: 'Bu işlem için yetkiniz yok.' }
    return { error: hataMetni }
  }
  if (!data || data.length === 0) return { error: 'Mesajın durumu değişmiş; sayfayı yenileyin.' }
  revalidatePath(`/${tenantSlug}/mesajlar`)
  revalidatePath(`/${tenantSlug}/duyurular`)
  return { success: true }
}

/** WhatsApp mesajı elle gönderildi olarak işaretlenir. */
export async function mesajGonderildi(tenantSlug: string, mesajId: string): Promise<MesajSonuc> {
  return guncelle(tenantSlug, mesajId, { status: 'sent', sent_at: new Date().toISOString() }, ['queued'], 'Mesaj işaretlenemedi.')
}

export async function mesajIptal(tenantSlug: string, mesajId: string): Promise<MesajSonuc> {
  return guncelle(tenantSlug, mesajId, { status: 'cancelled' }, ['queued'], 'Mesaj iptal edilemedi.')
}

export async function mesajYenidenDene(tenantSlug: string, mesajId: string): Promise<MesajSonuc> {
  return guncelle(tenantSlug, mesajId, { status: 'queued' }, ['failed', 'cancelled'], 'Mesaj yeniden kuyruğa alınamadı.')
}

export type KuyrukSonuc = {
  error?: string
  sent?: number
  failed?: number
  skipped?: number
}

/** SMS ve e-posta kuyruğunu şimdi işler. */
export async function kuyruguSimdiIsle(tenantSlug: string): Promise<KuyrukSonuc> {
  const context = await requireModuleContext(tenantSlug, 'communication')
  if (!hasPermission(context, 'communication.message.send')) return { error: 'Bu işlem için yetkiniz yok.' }
  const r = await kuyruguIsle(context.tenant.id)
  revalidatePath(`/${tenantSlug}/mesajlar`)
  revalidatePath(`/${tenantSlug}/duyurular`)
  if (r.error) return { error: r.error, sent: r.sent, failed: r.failed, skipped: r.skipped }
  return { sent: r.sent, failed: r.failed, skipped: r.skipped }
}
