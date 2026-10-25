'use client'

import { useRouter, usePathname, useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'
import { Loader2, Search, X } from 'lucide-react'

import { Input } from '@/components/ui/input'

/** Veli listesi arama kutusu — 300 ms geciktirmeli, URL'de ?q ile tutar. */
export function VeliArama({ initialQuery }: { initialQuery: string }) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [isPending, startTransition] = useTransition()
  const [query, setQuery] = useState(initialQuery)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  function push(q: string) {
    const params = new URLSearchParams(searchParams.toString())
    if (q) params.set('q', q)
    else params.delete('q')
    params.delete('sayfa')
    startTransition(() => router.replace(`${pathname}?${params.toString()}`, { scroll: false }))
  }

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    if (query === initialQuery) return
    debounceRef.current = setTimeout(() => push(query), 300)
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query])

  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Veli adı veya telefon ile ara…"
        className="pl-9 pr-9"
        aria-label="Veli ara"
      />
      <span className="absolute right-3 top-1/2 -translate-y-1/2">
        {isPending ? (
          <Loader2 className="size-4 animate-spin text-muted-foreground" />
        ) : query ? (
          <button
            type="button"
            onClick={() => { setQuery(''); push('') }}
            className="text-muted-foreground hover:text-foreground"
            aria-label="Aramayı temizle"
          >
            <X className="size-4" />
          </button>
        ) : null}
      </span>
    </div>
  )
}
