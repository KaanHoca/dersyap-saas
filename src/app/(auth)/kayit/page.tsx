import type { Metadata } from 'next'

import { KayitFormu } from './kayit-formu'

export const metadata: Metadata = { title: 'Kayıt Ol' }

export default function KayitPage() {
  return <KayitFormu />
}
