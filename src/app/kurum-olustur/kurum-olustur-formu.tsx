'use client'

import { useActionState, useState } from 'react'
import { useFormStatus } from 'react-dom'
import { AlertCircle, GraduationCap, Loader2 } from 'lucide-react'

import { kurumOlustur, type KurumOlusturState } from './actions'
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
import { cn } from '@/lib/utils'

type TenantType = {
  code: string
  name: string
  description: string | null
  icon: string | null
}

function GonderButonu() {
  const { pending } = useFormStatus()

  return (
    <Button type="submit" className="w-full" disabled={pending}>
      {pending && <Loader2 className="size-4 animate-spin" />}
      Kurumu Oluştur
    </Button>
  )
}

export function KurumOlusturFormu({ tenantTypes, uyari }: { tenantTypes: TenantType[]; uyari?: React.ReactNode }) {
  const [state, formAction] = useActionState<KurumOlusturState, FormData>(
    kurumOlustur,
    {},
  )
  const [selectedType, setSelectedType] = useState<string>('')

  return (
    <div className="mx-auto flex min-h-svh w-full max-w-2xl flex-col justify-center gap-6 p-6">
      {uyari}
      <div className="flex flex-col items-center gap-2 text-center">
        <span className="flex size-11 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <GraduationCap className="size-6" />
        </span>
        <h1 className="text-2xl font-semibold">Kurumunuzu kuralım</h1>
        <p className="text-sm text-muted-foreground text-balance">
          Önce kurumunuzu oluşturalım. Ardından birkaç soruyla ekranları
          ihtiyaçlarınıza göre ayarlayıp ilk bilgilerinizi gireceğiz.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Kurum bilgileri</CardTitle>
          <CardDescription>
            Bu bilgiler öğrenci ve veli ekranlarında görünecek.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action={formAction} className="flex flex-col gap-5">
            {state.error && (
              <Alert variant="destructive">
                <AlertCircle />
                <AlertDescription>{state.error}</AlertDescription>
              </Alert>
            )}

            <div className="grid gap-2">
              <Label htmlFor="name">Kurum adı</Label>
              <Input
                id="name"
                name="name"
                placeholder="Örn. Atlas Eğitim Kurumları"
                required
                autoFocus
              />
            </div>

            <div className="grid gap-2">
              <Label>Kurum tipi</Label>
              <input type="hidden" name="tenantType" value={selectedType} required />
              <div className="grid gap-2 sm:grid-cols-2">
                {tenantTypes.map((type) => (
                  <button
                    key={type.code}
                    type="button"
                    onClick={() => setSelectedType(type.code)}
                    className={cn(
                      'rounded-lg border p-3 text-left transition-colors',
                      'hover:border-primary/50 hover:bg-accent/40',
                      selectedType === type.code &&
                        'border-primary bg-accent ring-1 ring-primary',
                    )}
                  >
                    <span className="block text-sm font-medium">{type.name}</span>
                    {type.description && (
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {type.description}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="branchName">
                Şube adı{' '}
                <span className="font-normal text-muted-foreground">(isteğe bağlı)</span>
              </Label>
              <Input id="branchName" name="branchName" placeholder="Merkez" />
              <p className="text-xs text-muted-foreground">
                Tek şubeniz varsa boş bırakabilirsiniz.
              </p>
            </div>

            <GonderButonu />
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
