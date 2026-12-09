import { timingSafeEqual } from 'node:crypto'

import { kuyruguIsle } from '@/lib/messaging/kuyruk'

/**
 * Mesaj kuyruğu işleyicisi — zamanlanmış görev ucu.
 *
 * Sunucudaki cron her 5 dakikada çağırır:
 *   curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" https://<alan>/api/zamanlanmis/mesajlar
 *
 * Mesajların kuyruğa girmesi (hatırlatma, gecikmiş taksit) veritabanında
 * pg_cron ile; burası yalnız gönderimi yapar.
 */
export const dynamic = 'force-dynamic'

function yetkili(request: Request): boolean {
  const secret = process.env.CRON_SECRET
  if (!secret || secret.length < 16) return false
  const header = request.headers.get('authorization') ?? ''
  const expected = `Bearer ${secret}`
  const a = Buffer.from(header)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}

export async function POST(request: Request) {
  if (!yetkili(request)) {
    return Response.json({ error: 'Yetkisiz.' }, { status: 401 })
  }
  const sonuc = await kuyruguIsle(undefined, 200)
  return Response.json(sonuc)
}
