'use client'

import { useActionState } from 'react'
import { useFormStatus } from 'react-dom'
import { AlertCircle, Loader2 } from 'lucide-react'

import { sifreGuncelle, type ActionState } from '../actions'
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

function KaydetButonu() {
  const { pending } = useFormStatus()

  return (
    <Button type="submit" size="lg" className="w-full" disabled={pending}>
      {pending && <Loader2 className="size-4 animate-spin" />}
      Şifreyi Kaydet
    </Button>
  )
}

export function SifreSifirlaFormu({ email }: { email: string }) {
  const [state, formAction] = useActionState<ActionState, FormData>(sifreGuncelle, {})

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Yeni şifre belirleyin</CardTitle>
        <CardDescription>
          {email ? <><span className="font-medium text-foreground">{email}</span> hesabı için yeni şifre.</> : 'Hesabınız için yeni şifre.'}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="flex flex-col gap-4">
          {state.error && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertDescription>{state.error}</AlertDescription>
            </Alert>
          )}

          {/* Parola yöneticileri hangi hesaba kaydedeceğini bilsin. */}
          <input type="email" name="username" value={email} autoComplete="username" readOnly hidden />

          <div className="grid gap-2">
            <Label htmlFor="password">Yeni şifre</Label>
            <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required />
            <p className="text-xs text-muted-foreground">En az 8 karakter; en az bir harf ve bir rakam.</p>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="passwordRepeat">Yeni şifre (tekrar)</Label>
            <Input id="passwordRepeat" name="passwordRepeat" type="password" autoComplete="new-password" minLength={8} required />
          </div>

          <KaydetButonu />
        </form>
      </CardContent>
    </Card>
  )
}
