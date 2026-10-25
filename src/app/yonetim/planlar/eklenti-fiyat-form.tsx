'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { eklentiFiyatGuncelle } from '../actions'

export function EklentiFiyatForm({
  code,
  name,
  monthly,
}: {
  code: string
  name: string
  monthly: number
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [value, setValue] = useState(String(monthly))

  function kaydet() {
    startTransition(async () => {
      const r = await eklentiFiyatGuncelle(code, Number(value) || 0)
      if (r.error) toast.error(r.error)
      else {
        toast.success(`"${name}" fiyatı güncellendi.`)
        router.refresh()
      }
    })
  }

  const degisti = String(monthly) !== value.trim()

  return (
    <div className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
      <span className="flex-1 text-sm">{name}</span>
      <div className="relative w-32">
        <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
          ₺
        </span>
        <Input
          type="number"
          inputMode="decimal"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="pl-6 text-right"
          aria-label={`${name} aylık fiyat`}
        />
      </div>
      <Button
        size="sm"
        variant={degisti ? 'default' : 'outline'}
        onClick={kaydet}
        disabled={isPending || !degisti}
      >
        Kaydet
      </Button>
    </div>
  )
}
