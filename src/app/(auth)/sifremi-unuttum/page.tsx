import type { Metadata } from 'next'

import { SifremiUnuttumFormu } from './sifremi-unuttum-formu'

export const metadata: Metadata = { title: 'Şifremi Unuttum' }

export default function SifremiUnuttumPage() {
  return <SifremiUnuttumFormu />
}
