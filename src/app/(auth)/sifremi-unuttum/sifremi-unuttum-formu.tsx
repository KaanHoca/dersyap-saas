'use client'

import Link from 'next/link'
import { useActionState } from 'react'
import { useFormStatus } from 'react-dom'
import { AlertCircle, Loader2, MailCheck } from 'lucide-react'

import { sifreSifirlamaGonder, type ActionState } from '../actions'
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
      Sıfırlama Bağlantısı Gönder
    </Button>
  )
}

export function SifremiUnuttumFormu({ baglantiHatasi }: { baglantiHatasi?: string }) {
  const [state, formAction] = useActionState<ActionState, FormData>(
    sifreSifirlamaGonder,
    {},
  )

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Şifrenizi mi unuttunuz?</CardTitle>
        <CardDescription>
          E-posta adresinizi girin, sıfırlama bağlantısını gönderelim.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="flex flex-col gap-4">
          {(state.error || (baglantiHatasi && !state.success)) && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertDescription>{state.error ?? baglantiHatasi}</AlertDescription>
            </Alert>
          )}
          {state.success && (
            <Alert>
              <MailCheck />
              <AlertDescription>{state.success}</AlertDescription>
            </Alert>
          )}

          <div className="grid gap-2">
            <Label htmlFor="email">E-posta</Label>
            <Input id="email" name="email" type="email" autoComplete="email" required />
          </div>

          <GonderButonu />

          <p className="text-center text-sm text-muted-foreground">
            <Link href="/giris" className="text-foreground underline underline-offset-4">
              Giriş ekranına dön
            </Link>
          </p>
        </form>
      </CardContent>
    </Card>
  )
}
