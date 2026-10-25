import type { Metadata } from 'next'

import { GirisFormu } from './giris-formu'

export const metadata: Metadata = { title: 'Giriş Yap' }

export default async function GirisPage({ searchParams }: PageProps<'/giris'>) {
  const params = await searchParams
  const devam = typeof params.devam === 'string' ? params.devam : undefined

  return <GirisFormu devam={devam} />
}
