'use client'

import { useRouter, usePathname } from 'next/navigation'

import { Input } from '@/components/ui/input'

/** Ay seçici — hak ediş dönemi ?ay=YYYY-MM olarak URL'de tutulur. */
export function AySecici({ value }: { value: string }) {
  const router = useRouter()
  const pathname = usePathname()
  return (
    <Input
      type="month"
      value={value}
      onChange={(e) => {
        const v = e.target.value
        router.replace(`${pathname}${v ? `?ay=${v}` : ''}`, { scroll: false })
      }}
      className="w-40"
      aria-label="Dönem"
    />
  )
}
