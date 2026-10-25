'use client'

import { useRouter, usePathname, useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'
import { Loader2, Search, X } from 'lucide-react'

import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { STUDENT_STATUS_OPTIONS } from '@/lib/students'
import { cn } from '@/lib/utils'

/**
 * Öğrenci listesi arama ve filtre çubuğu.
 *
 * Durum URL'de tutuluyor (?q, ?durum): sayfa yenilendiğinde ya da paylaşıldığında
 * filtre korunur, geri tuşu çalışır. Arama kutusu 300 ms geciktiriliyor; her
 * tuş vuruşunda sunucuya gitmek, uzak veritabanında gereksiz yük ve titreme
 * yaratır.
 */
export function OgrenciArama({
  initialQuery,
  initialStatus,
}: {
  initialQuery: string
  initialStatus: string
}) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [isPending, startTransition] = useTransition()

  const [query, setQuery] = useState(initialQuery)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  function pushParams(next: { q?: string; durum?: string }) {
    const params = new URLSearchParams(searchParams.toString())

    if (next.q !== undefined) {
      if (next.q) params.set('q', next.q)
      else params.delete('q')
    }
    if (next.durum !== undefined) {
      if (next.durum) params.set('durum', next.durum)
      else params.delete('durum')
    }
    // Filtre değişince ilk sayfaya dön; 5. sayfadayken arama yapıp boş sonuç
    // görmek kafa karıştırır.
    params.delete('sayfa')

    startTransition(() => {
      router.replace(`${pathname}?${params.toString()}`, { scroll: false })
    })
  }

  // query değiştiğinde geciktirerek URL'i güncelle
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    if (query === initialQuery) return

    debounceRef.current = setTimeout(() => pushParams({ q: query }), 300)
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
    // pushParams her render'da yeniden oluşur; yalnızca query'yi izliyoruz.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query])

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="İsim, telefon veya öğrenci no ile ara…"
          className="pl-9 pr-9"
          aria-label="Öğrenci ara"
        />
        <span className="absolute right-3 top-1/2 -translate-y-1/2">
          {isPending ? (
            <Loader2 className="size-4 animate-spin text-muted-foreground" />
          ) : query ? (
            <button
              type="button"
              onClick={() => {
                setQuery('')
                pushParams({ q: '' })
              }}
              className="text-muted-foreground hover:text-foreground"
              aria-label="Aramayı temizle"
            >
              <X className="size-4" />
            </button>
          ) : null}
        </span>
      </div>

      <Select
        items={{
          all: 'Tüm durumlar',
          ...Object.fromEntries(STUDENT_STATUS_OPTIONS.map((o) => [o.value, o.label])),
        }}
        value={initialStatus || 'all'}
        onValueChange={(v) => pushParams({ durum: !v || v === 'all' ? '' : v })}
      >
        <SelectTrigger className={cn('w-full sm:w-44')} aria-label="Duruma göre filtrele">
          <SelectValue placeholder="Tüm durumlar" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Tüm durumlar</SelectItem>
          {STUDENT_STATUS_OPTIONS.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
