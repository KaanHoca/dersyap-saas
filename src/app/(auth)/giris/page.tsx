import type { Metadata } from 'next'

import { GirisFormu } from './giris-formu'

/** E-posta bağlantısı uçlarının (/auth/confirm, /auth/callback) döndürdüğü hatalar. */
const HATALAR: Record<string, string> = {
  dogrulama: 'Doğrulama bağlantısı geçersiz ya da süresi dolmuş. Giriş yapmayı deneyin; olmazsa yeniden kayıt olun.',
  'eksik-kod': 'Bağlantı eksik. E-postadaki bağlantıyı tam olarak açtığınızdan emin olun.',
}

export const metadata: Metadata = { title: 'Giriş Yap' }

export default async function GirisPage({ searchParams }: PageProps<'/giris'>) {
  const params = await searchParams
  const devam = typeof params.devam === 'string' ? params.devam : undefined
  const hata = typeof params.hata === 'string' ? HATALAR[params.hata] : undefined

  return <GirisFormu devam={devam} baglantiHatasi={hata} />
}
