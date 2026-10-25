import Link from 'next/link'
import {
  CalendarDays,
  ClipboardCheck,
  GraduationCap,
  LineChart,
  MonitorSmartphone,
  Users,
  Wallet,
} from 'lucide-react'

import { ButtonLink } from '@/components/ui/button-link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

const OZELLIKLER = [
  {
    icon: Users,
    title: 'Öğrenci ve veli kaydı',
    description:
      'Kardeş ilişkileri, veli iletişimi ve belgeler tek yerde. Kurumunuza özel alanlar tanımlayın.',
  },
  {
    icon: CalendarDays,
    title: 'Ders programı',
    description:
      'Haftalık tekrarlayan dersleri bir kez tanımlayın, dönem boyunca otomatik oluşsun. Derslik ve öğretmen çakışmaları engellenir.',
  },
  {
    icon: ClipboardCheck,
    title: 'Yoklama',
    description:
      'İki tıkla yoklama alın. Devamsızlık raporları ve veli bildirimleri kendiliğinden üretilsin.',
  },
  {
    icon: Wallet,
    title: 'Tahsilat takibi',
    description:
      'Taksit planları, gecikmiş alacaklar ve tahsilat performansı. Kimden ne zaman ne alacağınızı bilin.',
  },
  {
    icon: LineChart,
    title: 'Başarı takibi',
    description:
      'Deneme sonuçları, ödev ve konu takibi. Öğrencinin gelişimini veliye somut gösterin.',
  },
  {
    icon: MonitorSmartphone,
    title: 'Veli portalı',
    description:
      'Veli devam, ödeme ve başarı bilgisine kendi girsin. Telefon trafiğiniz azalsın.',
  },
]

const KURUM_TIPLERI = [
  'Dershane',
  'Özel ders',
  'Dil kursu',
  'Müzik kursu',
  'Sanat atölyesi',
  'Spor okulu',
  'Sürücü kursu',
  'Meslek kursu',
]

export default function AnaSayfa() {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="border-b">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-6">
          <Link href="/" className="flex items-center gap-2 font-semibold">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <GraduationCap className="size-4" />
            </span>
            DersYap
          </Link>
          <nav className="flex items-center gap-2">
            <ButtonLink href="/giris" variant="ghost" size="sm">
              Giriş Yap
            </ButtonLink>
            <ButtonLink href="/kayit" size="sm">
              Ücretsiz Başla
            </ButtonLink>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto w-full max-w-6xl px-6 py-20 md:py-28">
          <div className="mx-auto max-w-2xl text-center">
            <p className="mb-4 text-sm font-medium text-muted-foreground">
              Eğitim kurumları için yönetim platformu
            </p>
            <h1 className="text-4xl font-semibold tracking-tight text-balance md:text-5xl">
              Kursunuzu yönetmek defterde bitmez
            </h1>
            <p className="mt-5 text-lg text-muted-foreground text-pretty">
              Öğrenci kaydından ders programına, yoklamadan tahsilata kadar
              kurumunuzun tüm işleyişi tek panelde. Kurumunuzun türü ne olursa
              olsun.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <ButtonLink href="/kayit" size="lg">
                14 gün ücretsiz deneyin
              </ButtonLink>
              <ButtonLink href="/iletisim" variant="outline" size="lg">
                Demo talep edin
              </ButtonLink>
            </div>
            <p className="mt-4 text-xs text-muted-foreground">
              Kredi kartı gerekmez · Kurulum ücreti yok
            </p>
          </div>

          <div className="mt-12 flex flex-wrap items-center justify-center gap-2">
            {KURUM_TIPLERI.map((tip) => (
              <span
                key={tip}
                className="rounded-full border bg-muted/40 px-3 py-1 text-xs text-muted-foreground"
              >
                {tip}
              </span>
            ))}
          </div>
        </section>

        <section className="border-t bg-muted/20">
          <div className="mx-auto w-full max-w-6xl px-6 py-20">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">
                Kurumunuzun ihtiyacı kadar
              </h2>
              <p className="mt-3 text-muted-foreground text-pretty">
                Modüller kurum tipinize göre açılır. Kullanmadığınız hiçbir şey
                ekranınızı meşgul etmez.
              </p>
            </div>

            <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {OZELLIKLER.map((ozellik) => (
                <Card key={ozellik.title}>
                  <CardHeader>
                    <span className="flex size-9 items-center justify-center rounded-lg bg-primary/15 text-primary-accent">
                      <ozellik.icon className="size-4.5" />
                    </span>
                    <CardTitle className="mt-3 text-base">{ozellik.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground text-pretty">
                      {ozellik.description}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-4 px-6 py-8 text-sm text-muted-foreground sm:flex-row">
          <span>© {new Date().getFullYear()} DersYap</span>
          <nav className="flex flex-wrap items-center gap-4">
            <Link href="/kvkk" className="hover:text-foreground">
              KVKK
            </Link>
            <Link href="/gizlilik" className="hover:text-foreground">
              Gizlilik
            </Link>
            <Link href="/kosullar" className="hover:text-foreground">
              Kullanım Koşulları
            </Link>
            <Link href="/iletisim" className="hover:text-foreground">
              İletişim
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  )
}
