'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, Check, Loader2 } from 'lucide-react'

import { temaDegistir } from './actions'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { TEMALAR, type TemaKodu } from '@/lib/tema'
import { cn } from '@/lib/utils'

/** Düzendeki tema işaretçisini değiştirir: sayfa yenilenmeden yeni renkler görünür. */
function temayiUygula(kod: TemaKodu) {
  document.querySelector<HTMLElement>('[data-tema]')?.setAttribute('data-tema', kod)
}

export function TemaSecici({ tenantSlug, secili }: { tenantSlug: string; secili: TemaKodu }) {
  const router = useRouter()
  const [tema, setTema] = useState<TemaKodu>(secili)
  const [hata, setHata] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function sec(kod: TemaKodu) {
    if (kod === tema) return
    const onceki = tema
    setTema(kod)
    setHata(null)
    temayiUygula(kod)
    startTransition(async () => {
      const r = await temaDegistir(tenantSlug, kod)
      if (r.error) {
        setTema(onceki)
        temayiUygula(onceki)
        setHata(r.error)
        return
      }
      router.refresh()
    })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Panel teması
          {isPending && <Loader2 className="size-4 animate-spin text-muted-foreground" aria-label="Kaydediliyor" />}
        </CardTitle>
        <CardDescription>
          Kurumunuzdaki herkes paneli bu renklerle görür. Seçtiğiniz anda uygulanır.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <fieldset className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <legend className="sr-only">Panel teması</legend>
          {TEMALAR.map((t) => {
            const aktif = t.kod === tema
            return (
              <label
                key={t.kod}
                className={cn(
                  'group relative flex cursor-pointer flex-col gap-2.5 rounded-xl p-2.5 transition-shadow',
                  'has-focus-visible:ring-3 has-focus-visible:ring-ring/50',
                  aktif ? 'neu-inset-sm' : 'shadow-xs hover:shadow-sm',
                )}
              >
                <input
                  type="radio"
                  name="tema"
                  value={t.kod}
                  checked={aktif}
                  onChange={() => sec(t.kod)}
                  className="sr-only"
                />
                {/* Küçük önizleme: zemin, kenar menü şeridi, vurgu düğmesi, bağlantı rengi */}
                <span
                  aria-hidden
                  className="flex h-16 overflow-hidden rounded-lg ring-1 ring-foreground/10"
                  style={{ backgroundColor: t.zemin }}
                >
                  <span className="w-5 shrink-0 bg-black/[0.06]" />
                  <span className="flex flex-1 flex-col justify-center gap-1.5 px-2.5">
                    <span className="h-1.5 w-12 rounded-full" style={{ backgroundColor: t.yazi }} />
                    <span className="flex items-center gap-1.5">
                      <span className="h-4 w-10 rounded" style={{ backgroundColor: t.vurgu }} />
                      <span className="h-4 w-7 rounded bg-black/[0.07]" />
                    </span>
                  </span>
                </span>
                <span className="flex items-start justify-between gap-2 px-0.5">
                  <span className="flex flex-col">
                    <span className={cn('text-sm font-medium', aktif && 'text-primary-accent')}>{t.ad}</span>
                    <span className="text-xs text-muted-foreground">{t.aciklama}</span>
                  </span>
                  {aktif && <Check className="mt-0.5 size-4 shrink-0 text-primary-accent" aria-hidden />}
                </span>
              </label>
            )
          })}
        </fieldset>
        {hata && (
          <p role="alert" className="flex items-center gap-1.5 text-sm text-destructive">
            <AlertCircle className="size-4" />
            {hata}
          </p>
        )}
      </CardContent>
    </Card>
  )
}
