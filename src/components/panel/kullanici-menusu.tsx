'use client'

import { LogOut, Settings, User } from 'lucide-react'
import Link from 'next/link'

import { cikisYap } from '@/app/(auth)/actions'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

type Props = {
  fullName: string
  email: string
  title: string | null
  tenantSlug: string
}

/** Ad ve soyadın baş harfleri. Türkçe harflerde toLocaleUpperCase('tr') şart:
 *  standart toUpperCase() 'i' harfini 'I' yapar, 'İ' değil. */
function bashHarfler(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  const first = parts[0]!.charAt(0)
  const last = parts.length > 1 ? parts[parts.length - 1]!.charAt(0) : ''
  return (first + last).toLocaleUpperCase('tr-TR')
}

export function KullaniciMenusu({ fullName, email, title, tenantSlug }: Props) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" className="h-9 gap-2 px-2" />}
      >
        <Avatar className="size-7">
          <AvatarFallback className="text-xs">{bashHarfler(fullName)}</AvatarFallback>
        </Avatar>
        <span className="hidden text-sm sm:inline">{fullName}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {/* Base UI: GroupLabel bir Menu.Group içinde olmalı, yoksa menü açılırken hata fırlatır. */}
        <DropdownMenuGroup>
          <DropdownMenuLabel className="font-normal">
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-medium">{fullName}</span>
              <span className="truncate text-xs text-muted-foreground">{email}</span>
              {title && (
                <span className="text-xs text-muted-foreground">{title}</span>
              )}
            </div>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem render={<Link href={`/${tenantSlug}/hesabim`} />}>
          <User className="size-4" />
          Hesabım
        </DropdownMenuItem>
        <DropdownMenuItem render={<Link href="/panel" />}>
          <Settings className="size-4" />
          Kurum değiştir
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <form action={cikisYap}>
          <DropdownMenuItem
            render={<button type="submit" className="w-full cursor-pointer" />}
          >
            <LogOut className="size-4" />
            Çıkış yap
          </DropdownMenuItem>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
