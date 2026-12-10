'use client'

import Link from 'next/link'
import { useActionState } from 'react'
import { useFormStatus } from 'react-dom'
import { AlertCircle, Loader2 } from 'lucide-react'

import { girisYap, type ActionState } from '../actions'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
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
      Giriş Yap
    </Button>
  )
}

export function GirisFormu({ devam, baglantiHatasi }: { devam?: string; baglantiHatasi?: string }) {
  const [state, formAction] = useActionState<ActionState, FormData>(girisYap, {})

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Hoş geldiniz</CardTitle>
        <CardDescription>
          Kurumunuzu yönetmek için hesabınıza giriş yapın.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="flex flex-col gap-4">
          {devam && <input type="hidden" name="devam" value={devam} />}

          {(state.error || baglantiHatasi) && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertDescription>{state.error ?? baglantiHatasi}</AlertDescription>
            </Alert>
          )}

          <div className="grid gap-2">
            <Label htmlFor="email">E-posta</Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="ornek@kurumunuz.com"
              required
            />
          </div>

          <div className="grid gap-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="password">Şifre</Label>
              <Link
                href="/sifremi-unuttum"
                className="text-sm text-muted-foreground underline-offset-4 hover:underline"
              >
                Şifremi unuttum
              </Link>
            </div>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </div>

          <GonderButonu />

          <p className="text-center text-sm text-muted-foreground">
            Hesabınız yok mu?{' '}
            <Link
              href={devam ? `/kayit?devam=${encodeURIComponent(devam)}` : '/kayit'}
              className="text-foreground underline underline-offset-4"
            >
              Ücretsiz deneyin
            </Link>
          </p>
        </form>
      </CardContent>
    </Card>
  )
}
