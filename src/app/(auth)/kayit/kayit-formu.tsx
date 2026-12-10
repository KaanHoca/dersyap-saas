'use client'

import Link from 'next/link'
import { useActionState } from 'react'
import { useFormStatus } from 'react-dom'
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react'

import { kayitOl, type ActionState } from '../actions'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { ButtonLink } from '@/components/ui/button-link'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

function GonderButonu() {
  const { pending } = useFormStatus()

  return (
    <Button type="submit" size="lg" className="w-full" disabled={pending}>
      {pending && <Loader2 className="size-4 animate-spin" />}
      Hesap Oluştur
    </Button>
  )
}

export function KayitFormu({ davet }: { davet?: { devam: string; email: string; kurum: string } }) {
  const [state, formAction] = useActionState<ActionState, FormData>(kayitOl, {})
  const girisHref = davet ? `/giris?devam=${encodeURIComponent(davet.devam)}` : '/giris'

  if (state.success) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl">
            <CheckCircle2 className="size-5 text-emerald-600" />
            E-postanızı kontrol edin
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">{state.success}</p>
          <ButtonLink href={girisHref} variant="outline" className="w-full">
            Giriş ekranına dön
          </ButtonLink>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">{davet ? 'Hesabınızı oluşturun' : '14 gün ücretsiz deneyin'}</CardTitle>
        <CardDescription>
          {davet
            ? `${davet.kurum} davetine katılmak için hesap oluşturun.`
            : 'Kredi kartı gerekmez. Kurumunuzu birkaç dakikada kurun.'}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="flex flex-col gap-4">
          {davet && <input type="hidden" name="devam" value={davet.devam} />}
          {state.error && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertDescription>{state.error}</AlertDescription>
            </Alert>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="firstName">Ad</Label>
              <Input id="firstName" name="firstName" autoComplete="given-name" required />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="lastName">Soyad</Label>
              <Input id="lastName" name="lastName" autoComplete="family-name" required />
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="email">E-posta</Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="ornek@kurumunuz.com"
              defaultValue={davet?.email}
              readOnly={!!davet}
              required
            />
            {davet && <p className="text-xs text-muted-foreground">Davet bu adrese yapıldı.</p>}
          </div>

          <div className="grid gap-2">
            <Label htmlFor="password">Şifre</Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              required
            />
            <p className="text-xs text-muted-foreground">
              En az 8 karakter, bir harf ve bir rakam içermeli.
            </p>
          </div>

          <GonderButonu />

          <p className="text-center text-sm text-muted-foreground">
            Zaten hesabınız var mı?{' '}
            <Link href={girisHref} className="text-foreground underline underline-offset-4">
              Giriş yapın
            </Link>
          </p>
        </form>
      </CardContent>
    </Card>
  )
}
