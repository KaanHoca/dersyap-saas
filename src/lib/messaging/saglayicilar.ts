import 'server-only'

/**
 * Mesaj gönderim sağlayıcıları.
 *
 * Platform düzeyinde yapılandırılır (ortam değişkenleri). Bir kanalın
 * sağlayıcısı tanımlı değilse o kanaldaki mesajlar kuyrukta bekler; hata
 * sayılmaz. WhatsApp otomatik gönderilmez: görevli mesajı hazır metinle açıp
 * kendisi gönderir (Mesajlar ekranı).
 *
 *   SMS (Netgsm):   NETGSM_USERCODE, NETGSM_PASSWORD, NETGSM_MSGHEADER
 *   E-posta (Resend): RESEND_API_KEY, MAIL_FROM ("DersYap <bildirim@dersyap.com>")
 */

export type GonderimSonucu = { ok: true; ref?: string } | { ok: false; error: string }

export type Kanal = 'sms' | 'email'

export function yapilandirilmisKanallar(): Kanal[] {
  const out: Kanal[] = []
  if (process.env.NETGSM_USERCODE && process.env.NETGSM_PASSWORD && process.env.NETGSM_MSGHEADER) out.push('sms')
  if (process.env.RESEND_API_KEY && process.env.MAIL_FROM) out.push('email')
  return out
}

/** Türkiye cep numarasını 905XXXXXXXXX biçimine getirir; geçersizse null. */
export function normalizeTrMobile(phone: string | null | undefined): string | null {
  const digits = (phone ?? '').replace(/\D/g, '')
  let n = digits
  if (n.startsWith('0090')) n = n.slice(2)
  if (n.length === 11 && n.startsWith('0')) n = `9${n}`
  if (n.length === 10 && n.startsWith('5')) n = `90${n}`
  return /^905\d{9}$/.test(n) ? n : null
}

/**
 * Netgsm SMS gönderimi (GET/POST API). Başarılı yanıt "00 <görev no>" ya da
 * "01"/"02" ile başlar; diğer kodlar hata.
 */
export async function smsGonder(phone: string | null, text: string): Promise<GonderimSonucu> {
  const gsm = normalizeTrMobile(phone)
  if (!gsm) return { ok: false, error: 'Geçersiz cep telefonu numarası.' }

  const body = new URLSearchParams({
    usercode: process.env.NETGSM_USERCODE ?? '',
    password: process.env.NETGSM_PASSWORD ?? '',
    gsmno: gsm,
    message: text,
    msgheader: process.env.NETGSM_MSGHEADER ?? '',
    dil: 'TR',
  })

  try {
    const res = await fetch('https://api.netgsm.com.tr/sms/send/get', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
      signal: AbortSignal.timeout(15000),
    })
    const out = (await res.text()).trim()
    const [code, ref] = out.split(/\s+/)
    if (res.ok && code && ['00', '01', '02'].includes(code)) return { ok: true, ref }
    return { ok: false, error: `Netgsm yanıtı: ${out.slice(0, 120)}` }
  } catch (e) {
    return { ok: false, error: `SMS gönderilemedi: ${e instanceof Error ? e.message : 'bilinmeyen hata'}` }
  }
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
