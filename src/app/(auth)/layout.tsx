import Link from 'next/link'
import { DersYapLogo } from '@/components/marka/dersyap-logo'
import { baslikYaziTipi } from '@/components/tanitim/yazi-tipi'

export default function AuthLayout({ children }: LayoutProps<'/'>) {
  return (
    <div className="relative flex min-h-svh flex-col items-center justify-center gap-7 overflow-hidden bg-muted/30 p-6">
      {/* Marka tonlu yumuşak ışıma — palet rengiyle, yeni renk yok. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[36rem]"
        style={{
          background:
            'radial-gradient(48rem 22rem at 50% -6%, color-mix(in oklch, var(--primary) 22%, transparent), transparent 70%)',
        }}
      />

      <Link href="/" className={`${baslikYaziTipi.variable} flex items-center gap-2.5 text-lg font-semibold tracking-tight`}>
        <DersYapLogo className="h-8" />
        <span className="font-display text-xl">DersYap</span>
      </Link>

      {/* Kartı öne çıkar: auth zemininde belirgin yükselme gölgesi. */}
      <div className="w-full max-w-sm [&_[data-slot=card]]:shadow-lg">{children}</div>

      <p className="max-w-sm text-center text-xs text-balance text-muted-foreground">
        Devam ederek{' '}
        <Link href="/kosullar" className="underline underline-offset-4 hover:text-foreground">
          Kullanım Koşulları
        </Link>{' '}
        ve{' '}
        <Link href="/kvkk" className="underline underline-offset-4 hover:text-foreground">
          KVKK Aydınlatma Metni
        </Link>
        &apos;ni kabul etmiş olursunuz.
      </p>
    </div>
  )
}
