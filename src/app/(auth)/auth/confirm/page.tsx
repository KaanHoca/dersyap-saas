import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { baglantiyiDogrula } from './actions'

export const metadata: Metadata = { title: 'E-posta Bağlantısı' }

/**
 * E-posta bağlantılarının (kayıt doğrulama, şifre sıfırlama) açıldığı sayfa.
 *
 * Doğrulama sayfa açılınca değil, düğmeye basılınca (POST) yapılır: e-posta
 * güvenlik tarayıcıları (Outlook Safe Links vb.) bağlantıyı önceden açtığında
 * tek kullanımlık anahtar tüketilmez. Şablonlar: supabase/templates/.
 */
export default async function BaglantiOnayPage({ searchParams }: PageProps<'/auth/confirm'>) {
  const sp = await searchParams
  const tokenHash = typeof sp.token_hash === 'string' ? sp.token_hash : ''
  const tur = sp.type === 'recovery' ? 'recovery' : sp.type === 'email' || sp.type === 'signup' ? 'email' : null
  if (!tokenHash || !tur) redirect('/giris?hata=eksik-kod')

  const sifre = tur === 'recovery'

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">{sifre ? 'Şifre sıfırlama' : 'E-posta doğrulama'}</CardTitle>
        <CardDescription>
          {sifre
            ? 'Devam ederek yeni şifre belirleme ekranına geçersiniz.'
            : 'Devam ederek e-posta adresinizi doğrular ve kurum kurulumuna geçersiniz.'}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={baglantiyiDogrula}>
          <input type="hidden" name="token_hash" value={tokenHash} />
          <input type="hidden" name="type" value={tur} />
          <Button type="submit" size="lg" className="w-full">
            {sifre ? 'Yeni şifre belirle' : 'E-postamı doğrula'}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
