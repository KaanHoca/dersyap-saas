import 'server-only'

import { createAdminClient } from '@/lib/supabase/admin'
import { epostaGonder, smsGonder, yapilandirilmisKanallar } from './saglayicilar'

export type KuyrukSonucu = { sent: number; failed: number; skipped: number; error?: string }

/**
 * Sırası gelmiş SMS/e-posta mesajlarını sağlayıcıya iletir.
 *
 * Yönetim istemcisi (RLS'siz) kullanılır: zamanlanmış görev kullanıcı
 * bağlamında çalışmaz. Kullanıcıdan tetiklendiğinde (Mesajlar ekranı) çağıran
 * action izni denetler ve yalnız kendi kurumunun kimliğini verir.
 *
 * claim_queued_messages mesajları "FOR UPDATE SKIP LOCKED" ile alır; iki
 * işleyici aynı anda çalışsa da bir mesaj iki kez gönderilmez.
 */
export async function kuyruguIsle(tenantId?: string, limit = 100): Promise<KuyrukSonucu> {
  const kanallar = yapilandirilmisKanallar()
  const admin = createAdminClient()

  if (kanallar.length === 0) {
    let q = admin
      .from('messages')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'queued')
      .in('channel', ['sms', 'email'])
    if (tenantId) q = q.eq('tenant_id', tenantId)
    const { count } = await q
    return {
      sent: 0,
      failed: 0,
      skipped: count ?? 0,
      error: (count ?? 0) > 0 ? 'SMS ve e-posta sağlayıcısı yapılandırılmamış; mesajlar kuyrukta bekliyor.' : undefined,
    }
  }

  const { data, error } = await admin.rpc('claim_queued_messages', {
    p_limit: limit,
    p_tenant_id: tenantId,
    p_channels: kanallar,
  })
  if (error) {
    console.error('claim_queued_messages', error)
    return { sent: 0, failed: 0, skipped: 0, error: 'Kuyruk okunamadı.' }
  }

  let sent = 0
  let failed = 0
  for (const m of data ?? []) {
    const sonuc =
      m.channel === 'sms'
        ? await smsGonder(m.recipient_phone, m.body)
        : await epostaGonder(m.recipient_email, m.subject, m.body)

    const { error: e2 } = await admin.rpc('complete_message', {
      p_message_id: m.id,
      p_success: sonuc.ok,
      p_provider_ref: sonuc.ok ? sonuc.ref : undefined,
      p_error: sonuc.ok ? undefined : sonuc.error,
    })
    if (e2) console.error('complete_message', e2)
    if (sonuc.ok) sent++
    else failed++
  }

  return { sent, failed, skipped: 0 }
}
