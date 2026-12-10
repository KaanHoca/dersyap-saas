import type { Metadata } from 'next'
import { MailCheck } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { ButtonLink } from '@/components/ui/button-link'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { cikisYap } from '@/app/(auth)/actions'
import type { DavetOnizleme } from '@/lib/davet'
import { createClient } from '@/lib/supabase/server'
import { KatilFormu } from './katil-formu'

export const metadata: Metadata = { title: 'Davet' }

const DURUM: Record<Exclude<DavetOnizleme['status'], 'valid'>, string> = {
  used: 'Bu davet daha önce kabul edilmiş. Hesabınızla giriş yapabilirsiniz.',
  expired: 'Bu davetin süresi dolmuş. Kurumunuzdan yeni bir davet bağlantısı isteyin.',
  revoked: 'Bu davet iptal edilmiş. Kurumunuzdan yeni bir davet bağlantısı isteyin.',
}

export default async function DavetPage({ params }: PageProps<'/davet/[token]'>) {
  const { token } = await params
  const supabase = await createClient()
  const { data } = /^[0-9a-f]{16,200}$/.test(token)
    ? await supabase.rpc('invitation_preview', { p_token: token })
    : { data: null }
  const davet = data as DavetOnizleme | null

  if (!davet || davet.status !== 'valid') {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">{davet ? davet.tenant_name : 'Davet bulunamadı'}</CardTitle>
          <CardDescription>
            {davet ? DURUM[davet.status as keyof typeof DURUM] : 'Bağlantı hatalı ya da eksik. Kurumunuzdan bağlantıyı yeniden isteyin.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ButtonLink href="/giris" variant="outline" className="w-full">Giriş ekranı</ButtonLink>
        </CardContent>
      </Card>
    )
  }

  const { data: { user } } = await supabase.auth.getUser()
  const devam = encodeURIComponent(`/davet/${token}`)
  const kim = [davet.staff_name, davet.role_name].filter(Boolean).join(' · ')

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">{davet.tenant_name}</CardTitle>
        <CardDescription>
          {kim ? `${kim} olarak` : 'Ekibe'} katılmanız için davet edildiniz. Katıldığınızda haftalık ders çizelgenizi
          kendi hesabınızdan görebilirsiniz.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex items-start gap-2 rounded-lg border bg-muted/40 p-3 text-sm">
          <MailCheck className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <span>
            Davet <span className="font-medium">{davet.email}</span> adresine yapıldı; bu adresle giriş yapın ya da hesap
            oluşturun.
          </span>
        </div>

        {!user ? (
          <div className="flex flex-col gap-2">
            <ButtonLink href={`/kayit?devam=${devam}`} className="w-full">Hesap oluştur</ButtonLink>
            <ButtonLink href={`/giris?devam=${devam}`} variant="outline" className="w-full">Zaten hesabım var</ButtonLink>
          </div>
        ) : user.email?.toLowerCase() !== davet.email.toLowerCase() ? (
          <div className="flex flex-col gap-3 text-sm">
            <p className="text-muted-foreground">
              Şu an <span className="font-medium text-foreground">{user.email}</span> hesabıyla girişlisiniz. Çıkış yapıp
              davet edilen adresle giriş yaptıktan sonra bu bağlantıyı yeniden açın.
            </p>
            <form action={cikisYap}>
              <Button type="submit" variant="outline" className="w-full">Çıkış yap</Button>
            </form>
          </div>
        ) : (
          <KatilFormu token={token} />
        )}
      </CardContent>
    </Card>
  )
}
