import type { Metadata } from 'next'

import { SifremiUnuttumFormu } from './sifremi-unuttum-formu'

export const metadata: Metadata = { title: 'Şifremi Unuttum' }

export default async function SifremiUnuttumPage({ searchParams }: PageProps<'/sifremi-unuttum'>) {
  const { hata } = await searchParams
  const baglantiHatasi = hata === 'baglanti'
    ? 'Sıfırlama bağlantısı geçersiz ya da süresi dolmuş. Yeni bir bağlantı isteyin.'
    : undefined

  return <SifremiUnuttumFormu baglantiHatasi={baglantiHatasi} />
}
