import 'server-only'

/**
 * Mesaj gönderim sağlayıcıları.
 *
 * Platform düzeyinde yapılandırılır (ortam değişkenleri). Sağlayıcıyla giden
 * tek kanal e-posta; tanımlı değilse e-postalar kuyrukta bekler, hata sayılmaz.
 * WhatsApp otomatik gönderilmez: görevli mesajı hazır metinle açıp kendisi
 * gönderir (Mesajlar ekranı). SMS kanalı yok.
 *
 *   E-posta (Resend): RESEND_API_KEY, MAIL_FROM ("DersYap <bildirim@dersyap.com>")
 */

export type GonderimSonucu = { ok: true; ref?: string } | { ok: false; error: string }

export function epostaYapilandirildi(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.MAIL_FROM)
}

/** Resend ile düz metin e-posta. */
export async function epostaGonder(
  to: string | null,
  subject: string | null,
  text: string,
): Promise<GonderimSonucu> {
  if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return { ok: false, error: 'Geçersiz e-posta adresi.' }
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from: process.env.MAIL_FROM, to: [to], subject: subject || 'Bilgilendirme', text }),
      signal: AbortSignal.timeout(15000),
    })
    const json = (await res.json().catch(() => ({}))) as { id?: string; message?: string }
    if (res.ok && json.id) return { ok: true, ref: json.id }
    return { ok: false, error: `E-posta yanıtı: ${(json.message ?? res.statusText).slice(0, 120)}` }
  } catch (e) {
    return { ok: false, error: `E-posta gönderilemedi: ${e instanceof Error ? e.message : 'bilinmeyen hata'}` }
  }
}
