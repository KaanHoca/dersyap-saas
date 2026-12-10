/** Davet bağlantısının yolu: /davet/<anahtar>. Yönlendirmelerde yalnız bu biçim kabul edilir. */
export const DAVET_YOLU = /^\/davet\/[0-9a-f]{16,200}$/

/** E-posta doğrulamasından sonra davete dönmek için kullanılan çerez. */
export const DAVET_CEREZI = 'dy_davet'

export type DavetOnizleme = {
  tenant_name: string
  tenant_slug: string
  email: string
  staff_name: string | null
  role_name: string | null
  status: 'valid' | 'used' | 'expired' | 'revoked'
}
