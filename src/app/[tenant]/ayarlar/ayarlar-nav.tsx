'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { cn } from '@/lib/utils'

export function AyarlarNav({ items }: { items: { href: string; label: string }[] }) {
  const pathname = usePathname()
  // Ek alanlar sekmesi: kurum slug'ı yoldan alınır, yalnız yönetici ayarlarında görünür.
  const taban = /^\/[^/]+\/ayarlar/.exec(pathname)?.[0]
  const ekAlanlar = taban ? `${taban}/ek-alanlar` : null
  const tum =
    ekAlanlar && !items.some((it) => it.href === ekAlanlar)
      ? [...items, { href: ekAlanlar, label: 'Ek alanlar' }]
      : items
  return (
    <nav className="flex flex-wrap gap-1 rounded-lg border bg-muted/30 p-1">
      {tum.map((it) => {
        const active = pathname === it.href
        return (
          <Link
            key={it.href}
            href={it.href}
            className={cn(
              'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
              active ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {it.label}
          </Link>
        )
      })}
    </nav>
  )
}
