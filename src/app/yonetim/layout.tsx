import { notFound, redirect } from 'next/navigation'
import Link from 'next/link'
import { ShieldCheck } from 'lucide-react'

import { getCurrentUser } from '@/lib/auth/tenant-context'
import { amIPlatformAdmin } from '@/lib/platform'
import { YonetimNav } from './yonetim-nav'

/**
 * Platform yönetim kabuğu. Kiracı-üstü (cross-tenant) erişim: yalnızca
 * private.platform_admins'te kayıtlı kullanıcılar. Giriş yoksa /giris'e,
 * platform yöneticisi değilse 404'e düşer — panelin varlığı sızdırılmaz.
 */
export default async function YonetimLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser()
  if (!user) {
    redirect('/giris?devam=/yonetim')
  }
  if (!(await amIPlatformAdmin())) {
    notFound()
  }

  return (
    <div className="flex min-h-svh flex-col bg-muted/20">
      <header className="border-b bg-background">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link href="/yonetim" className="flex items-center gap-2 font-semibold">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary/15 text-primary-accent">
              <ShieldCheck className="size-5" />
            </span>
            DersYap Yönetim
          </Link>
          <YonetimNav />
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
    </div>
  )
}
