'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LogOut } from 'lucide-react'

import { cikisYap } from '@/app/(auth)/actions'

import { cn } from '@/lib/utils'

const LINKS: { href: string; label: string; exact?: boolean; also?: string }[] = [
  { href: '/yonetim', label: 'Kiracılar', exact: true, also: '/yonetim/kurumlar' },
  { href: '/yonetim/moduller', label: 'Modüller' },
  { href: '/yonetim/sektorler', label: 'Sektörler' },
  { href: '/yonetim/planlar', label: 'Planlar ve Fiyatlar' },
]

export function YonetimNav() {
  const pathname = usePathname()
  return (
    <nav className="flex flex-wrap items-center justify-end gap-1 text-sm">
      {LINKS.map((l) => {
        const active =
          (l.exact ? pathname === l.href : pathname.startsWith(l.href)) ||
          (l.also !== undefined && pathname.startsWith(l.also))
        return (
          <Link
            key={l.href}
            href={l.href}
            className={cn(
              'rounded-md px-3 py-1.5 transition-colors',
              active ? 'bg-muted font-medium text-foreground' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {l.label}
          </Link>
        )
      })}
      <Link
        href="/panel"
        className="ml-2 rounded-md px-3 py-1.5 text-muted-foreground transition-colors hover:text-foreground"
      >
        Siteye dön
      </Link>
      <form action={cikisYap}>
        <button
          type="submit"
          className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-muted-foreground transition-colors hover:text-foreground"
        >
          <LogOut className="size-4" />
          Çıkış yap
        </button>
      </form>
    </nav>
  )
}
