import { z } from 'zod'

/**
 * Ortam değişkenleri uygulama açılırken doğrulanır.
 *
 * Eksik bir anahtarın çalışma anında "Invalid API key" olarak ortaya çıkması,
 * hatayı bulmayı zorlaştırır. Burada baştan patlaması, hangi değişkenin eksik
 * olduğunu doğrudan söyler.
 */
const publicSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url({
    message: 'NEXT_PUBLIC_SUPABASE_URL geçerli bir adres olmalı.',
  }),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z
    .string()
    .min(1, 'NEXT_PUBLIC_SUPABASE_ANON_KEY tanımlı değil.'),
  NEXT_PUBLIC_SITE_URL: z.url().default('http://localhost:3000'),
})

/**
 * Next.js istemci paketine yalnızca doğrudan yazılmış process.env.X
 * ifadelerini gömer; process.env'i dinamik olarak dolaşmak tarayıcıda
 * undefined döner. Bu yüzden alanlar tek tek yazılıyor.
 */
export const env = publicSchema.parse({
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
})

/** Yalnızca sunucuda çağrılmalı. İstemciden çağrılırsa hata fırlatır. */
export function getServiceRoleKey(): string {
  if (typeof window !== 'undefined') {
    throw new Error('Service role anahtarı istemci tarafında kullanılamaz.')
  }

  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!key) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY tanımlı değil.')
  }
  return key
}
