import type { Metadata } from 'next'
import Link from 'next/link'
import type { ReactNode } from 'react'
import {
  BarChart3,
  CalendarOff,
  GraduationCap,
  KeyRound,
  Megaphone,
  MessageCircle,
  RotateCcw,
  UserPlus,
} from 'lucide-react'

import { CizelgeDemo } from '@/components/tanitim/cizelge-demo'
import { KurulumDemo } from '@/components/tanitim/kurulum-demo'
import { baslikYaziTipi } from '@/components/tanitim/yazi-tipi'
import { ButtonLink } from '@/components/ui/button-link'
import { whatsappBaglantisi } from '@/lib/iletisim'
import { cn } from '@/lib/utils'

export const metadata: Metadata = {
  title: { absolute: 'DersYap: Müzik ve sanat kursları için ders, yoklama ve ödeme takibi' },
  description:
    'Haftalık çizelge, yoklama, ders başı ödeme, ders paketleri, öğretmen hak edişi, repertuvar ve konser takibi. Müzik ve sanat kursları için tek panel. 14 gün ücretsiz deneyin.',
  openGraph: {
    title: 'DersYap: Kursunuzun haftası tek çizelgede',
    description:
      'Müzik ve sanat kursları için ders programı, yoklama, ders başı ödeme ve öğretmen hak edişi tek panelde.',
    locale: 'tr_TR',
    type: 'website',
  },
}

/* Bir dersin kurum içindeki yolu. Gerçek bir sıra olduğu için numaralı. */
const YOLCULUK = [
  {
    baslik: 'Deneme dersi',
    metin:
      'Arayan veliyi aday olarak kaydedersiniz; görüşme notları ve deneme dersi tarihi kaybolmaz. Kayıt olursa aday tek tıkla öğrenciye dönüşür.',
  },
  {
    baslik: 'Çizelgeye yerleşir',
    metin:
      'Haftalık ders saati bir kez girilir, dersler haftalarca ileriye kendiliğinden açılır. Kurumun kapalı günü, resmî tatil ve öğretmenin izin günü ders eklerken uyarılır.',
  },
  {
    baslik: 'Yoklama alınır',
    metin:
      'Öğretmen kendi hesabıyla girer, yalnız kendi çizelgesini görür ve yoklamayı dersin sonunda alır. Gelmeyen öğrenci telafi listesine düşer.',
  },
  {
    baslik: 'Hesaba yazılır',
    metin:
      'Ders başı çalışıyorsanız ders o günün ücretiyle veli hesabına borç yazılır; paketle çalışıyorsanız paketten bir hak düşer.',
  },
  {
    baslik: 'Veli öder',
    metin:
      'Veli bir dersi de öder, birikmiş borcun tamamını da. Fazla ödenen dersler peşin sayılır ve sıradaki derslere kendiliğinden işler.',
  },
  {
    baslik: 'Öğretmen hak edişi çıkar',
    metin:
      'Ay sonunda her öğretmenin verdiği dersler ve ücret türüne (ders başı, saatlik ya da aylık) göre hak edişi hesaplanmış olur.',
  },
]

const HESAPLAR = [
  { ad: 'Elif Yıldız', ders: 'Piyano', yapilan: 4, odenen: 8, durum: '4 ders peşin', tur: 'pesin' },
  { ad: 'Nehir Aksoy', ders: 'Şan', yapilan: 4, odenen: 10, durum: '6 ders peşin', tur: 'pesin' },
  { ad: 'Can Aydın', ders: 'Piyano', yapilan: 4, odenen: 4, durum: 'Hesap kapalı', tur: 'kapali' },
  { ad: 'Kerem Polat', ders: 'Bateri', yapilan: 3, odenen: 1, durum: '1.500 TL borç', tur: 'borc' },
  { ad: 'Ali Şahin', ders: 'Gitar', yapilan: 4, odenen: 2, durum: '1.400 TL borç', tur: 'borc' },
] as const

const GUNDELIK = [
  {
    icon: UserPlus,
    baslik: 'Aday ve ön kayıt',
    metin: 'Bilgi almak için arayan herkes bir listede: ilk görüşme, deneme dersi, kayıt ya da vazgeçti.',
  },
  {
    icon: MessageCircle,
    baslik: 'WhatsApp mesajları',
    metin:
      'Ders iptal olunca, telafi ayarlanınca ya da paket hakkı azalınca veliye gidecek mesaj şablonunuzdan hazırlanır; WhatsApp’tan tek dokunuşla gönderirsiniz.',
  },
  {
    icon: Megaphone,
    baslik: 'Duyurular',
    metin: 'Tatil, konser ya da dönem başı duyurusunu bir kez yazın, hazır metni velilere iletin.',
  },
  {
    icon: RotateCcw,
    baslik: 'Telafi takibi',
    metin: 'Gelmeyen ya da iptal edilen dersler telafi listesinde bekler; hangi telafinin hak edildiğini kurallarınız belirler.',
  },
  {
    icon: CalendarOff,
    baslik: 'Tatiller ve izinler',
    metin: 'Resmî tatillerde açık mısınız, siz seçersiniz. Öğretmenin izin günü çizelgede gri görünür.',
  },
  {
    icon: KeyRound,
    baslik: 'Roller ve yetkiler',
    metin: 'Yönetici, öğretmen, muhasebeci, asistan: herkes yalnız işinin gerektirdiği ekranları ve bilgileri görür.',
  },
  {
    icon: BarChart3,
    baslik: 'Raporlar',
    metin: 'Aylık tahsilat, devam oranı, doluluk ve öğrenci sayısı tek ekranda.',
  },
  {
    icon: GraduationCap,
    baslik: 'Öğrenci ve veli kartı',
    metin: 'Kardeşler, veliler, dersler, ödemeler ve notlar aynı sayfada; aradığınızı adıyla bulursunuz.',
  },
]

const KURUM_TURLERI = [
  'Müzik kursu',
  'Sanat atölyesi',
  'Dil kursu',
  'Dershane ve etüt merkezi',
  'Sınav hazırlık merkezi',
  'Spor okulu',
  'Sürücü kursu',
  'Meslek edindirme kursu',
  'Özel ders öğretmeni',
]

export default function AnaSayfa() {
  const whatsapp = whatsappBaglantisi()

  return (
    <div className={cn(baslikYaziTipi.variable, 'flex min-h-svh flex-col')}>
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-6 px-5 sm:px-6">
          <Logo />
          <nav className="hidden items-center gap-6 text-sm text-muted-foreground md:flex" aria-label="Sayfa bölümleri">
            <a href="#yolculuk" className="hover:text-foreground">Nasıl işler</a>
            <a href="#ders-hesabi" className="hover:text-foreground">Ders ödemeleri</a>
            <a href="#muzik-sanat" className="hover:text-foreground">Müzik ve sanat</a>
            <a href="#kurulum" className="hover:text-foreground">Kurulum</a>
          </nav>
          <div className="flex items-center gap-2">
            <ButtonLink href="/giris" variant="ghost" size="sm" className="h-9 px-3 text-sm">
              Giriş yap
            </ButtonLink>
            <ButtonLink href="/kayit" size="sm" className="h-9 border-primary-border px-3.5 text-sm">
              Ücretsiz başla
            </ButtonLink>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Açılış: başlık + canlı çizelge */}
        <section className="mx-auto w-full max-w-6xl px-5 pt-14 pb-20 sm:px-6 md:pt-20 md:pb-28">
          <div className="grid gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-end lg:gap-14">
            <div>
              <p className="text-sm font-medium text-primary-accent">Müzik ve sanat kursları için</p>
              <h1 className="mt-4 font-display text-[2.75rem] leading-[0.98] font-semibold tracking-[-0.035em] text-primary-foreground [font-stretch:92%] sm:text-6xl md:text-[4.75rem]">
                Kursunuzun haftası tek çizelgede
              </h1>
            </div>
            <div className="lg:pb-2">
              <p className="text-lg leading-relaxed text-muted-foreground">
                Öğretmenlerinizin elle tuttuğu haftalık ders tablosu burada kendini hesaplıyor: yoklama alındıkça ders
                veli hesabına yazılır, ödeme gelince kapanır, ay sonunda öğretmen hak edişi hazırdır.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <ButtonLink href="/kayit" size="lg" className="h-11 border-primary-border px-5 text-base">
                  14 gün ücretsiz deneyin
                </ButtonLink>
                {whatsapp && (
                  <WhatsAppButonu href={whatsapp} className="h-11 px-5 text-base">
                    WhatsApp’tan sorun
                  </WhatsAppButonu>
                )}
              </div>
              <p className="mt-3 text-sm text-muted-foreground">
                Kredi kartı istenmez. Deneme süresince bütün modüller açık.
              </p>
            </div>
          </div>

          <div className="mt-12 md:mt-14">
            <p className="mb-3 text-sm text-muted-foreground">
              Deneyin: boş bir saate dokunup ders ekleyin, bir derse dokunup yoklamayı işaretleyin.
            </p>
            <CizelgeDemo />
          </div>
        </section>

        {/* Bir dersin yolculuğu */}
        <section id="yolculuk" className="scroll-mt-16 border-t bg-sidebar/50">
          <div className="mx-auto grid w-full max-w-6xl gap-12 px-5 py-20 sm:px-6 md:py-28 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <BolumBasligi>Bir ders, baştan sona</BolumBasligi>
              <p className="mt-4 max-w-md text-muted-foreground">
                Deneme dersine gelen bir öğrencinin ilk telefondan öğretmen maaşına kadar izlediği yol. Her adım bir
                öncekinden beslenir; aynı bilgiyi iki kez girmezsiniz.
              </p>
            </div>
            <ol className="flex flex-col">
              {YOLCULUK.map((adim, i) => (
                <li key={adim.baslik} className="grid grid-cols-[3rem_1fr] gap-x-4 border-t py-6 first:border-t-0 first:pt-0 last:pb-0">
                  <span className="font-display text-3xl leading-none font-semibold text-primary-accent tabular-nums">
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="font-display text-xl font-semibold tracking-tight">{adim.baslik}</h3>
                    <p className="mt-1.5 leading-relaxed text-muted-foreground">{adim.metin}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Ders hesabı: koyu bant */}
        <section id="ders-hesabi" className="scroll-mt-16 bg-primary-foreground text-background">
          <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-5 py-20 sm:px-6 md:py-28 lg:grid-cols-2 lg:gap-16">
            <div>
              <h2 className="font-display text-4xl leading-[1.05] font-semibold tracking-[-0.03em] [font-stretch:92%] md:text-5xl">
                Sözleşme yok, dönem sonu hesabı yok
              </h2>
              <p className="mt-5 text-lg leading-relaxed text-background/80">
                Her ders, yoklaması alındığı gün veli hesabına yazılır. Veli ister o dersi, ister birikmiş borcun
                tamamını, isterse henüz yapılmamış dersleri önden öder.
              </p>
              <ul className="mt-8 flex flex-col gap-4 text-background/85">
                <Madde>Ödenen ders sayısı en eski dersten başlayarak borcu kapatır; artanı peşin olarak bekler.</Madde>
                <Madde>Ders ücreti sonradan artsa da peşin ödenmiş dersler eski fiyatından sayılır.</Madde>
                <Madde>Paketle çalışıyorsanız her derste paketten bir hak düşer, kalan hak öğrenci kartında görünür.</Madde>
              </ul>
            </div>

            <div className="rounded-2xl bg-card p-2 text-card-foreground shadow-2xl">
              <div className="flex items-center justify-between px-3 pt-2 pb-3">
                <p className="text-sm font-semibold">Ders hesapları</p>
                <p className="text-xs text-muted-foreground">Aralık</p>
              </div>
              <div className="overflow-hidden rounded-xl border">
                <table className="w-full text-sm">
                  <thead className="bg-muted/60 text-xs text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 text-left font-medium">Öğrenci</th>
                      <th className="hidden px-3 py-2 text-right font-medium sm:table-cell">Yapılan</th>
                      <th className="hidden px-3 py-2 text-right font-medium sm:table-cell">Ödenen</th>
                      <th className="px-3 py-2 text-right font-medium">Durum</th>
                    </tr>
                  </thead>
                  <tbody>
                    {HESAPLAR.map((h) => (
                      <tr key={h.ad} className="border-t">
                        <td className="px-3 py-2.5">
                          <span className="block font-medium">{h.ad}</span>
                          <span className="block text-xs text-muted-foreground">{h.ders}</span>
                        </td>
                        <td className="hidden px-3 py-2.5 text-right tabular-nums sm:table-cell">{h.yapilan}</td>
                        <td className="hidden px-3 py-2.5 text-right tabular-nums sm:table-cell">{h.odenen}</td>
                        <td className="px-3 py-2.5 text-right">
                          <span
                            className={cn(
                              'inline-flex rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap',
                              h.tur === 'pesin' && 'bg-accent text-accent-foreground',
                              h.tur === 'kapali' && 'bg-muted text-muted-foreground',
                              h.tur === 'borc' && 'bg-destructive/10 text-destructive',
                            )}
                          >
                            {h.durum}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 rounded-xl bg-accent/60 px-3 py-2.5 text-sm">
                <span>
                  <span className="font-medium">Nehir Aksoy</span> 10 ders ödedi
                </span>
                <span className="text-accent-foreground">4’ü yapılan derslere, 6’sı peşin</span>
              </div>
            </div>
          </div>
        </section>

        {/* Müzik ve sanata özel */}
        <section id="muzik-sanat" className="scroll-mt-16">
          <div className="mx-auto w-full max-w-6xl px-5 py-20 sm:px-6 md:py-28">
            <div className="max-w-2xl">
              <BolumBasligi>Müzik ve sanat kursunun kendi işleri</BolumBasligi>
              <p className="mt-4 text-muted-foreground">
                Genel bir okul yazılımında olmayan, ama sizin her hafta uğraştığınız şeyler.
              </p>
            </div>

            <div className="mt-12 grid overflow-hidden rounded-2xl border bg-card md:grid-cols-2">
              <Ozellik
                baslik="Ders paketleri"
                metin="4 ya da 8 derslik paketler tanımlayın; her derste paketten bir hak düşer. Haber vermeden gelmeyen ya da geç iptal eden öğrencide hak düşsün mü, kuralı siz koyarsınız."
                className="border-b md:border-r"
              >
                <div className="flex items-center gap-1.5" aria-hidden>
                  {Array.from({ length: 8 }, (_, i) => (
                    <span key={i} className={cn('size-3.5 rounded-full', i < 5 ? 'bg-primary-accent' : 'border-2 border-primary-border')} />
                  ))}
                </div>
                <p className="mt-2 text-sm">
                  <span className="font-medium">Mira Karaca</span>, 8 derslik piyano paketi: 3 ders kaldı
                </p>
              </Ozellik>

              <Ozellik
                baslik="Gelişim ve repertuvar"
                metin="Öğrencinin seviye geçmişi, çalıştığı eserler ve girdiği sınavlar: kur geçiş, ABRSM, Trinity, konservatuvar."
                className="border-b"
              >
                <ul className="flex flex-col gap-1.5 text-sm">
                  <Satir sol="Clementi, Sonatin Op. 36 No. 1" sag="Tamamlandı" />
                  <Satir sol="Beethoven, Für Elise" sag="Çalışılıyor" vurgu />
                  <Satir sol="ABRSM Grade 3" sag="Mart sınavı" />
                </ul>
              </Ozellik>

              <Ozellik
                baslik="Konser ve etkinlikler"
                metin="Yıl sonu konseri, resital ya da atölye: kimin sahneye çıkacağı ve hangi sırayla çalacağı tek listede."
                className="border-b md:border-r md:border-b-0"
              >
                <ol className="flex flex-col gap-1.5 text-sm">
                  <Satir sol="1. Ada Yalçın" sag="Piyano" />
                  <Satir sol="2. Nil Ateş" sag="Ukulele" />
                  <Satir sol="3. Nehir Aksoy" sag="Şan" />
                </ol>
              </Ozellik>

              <Ozellik
                baslik="Enstrüman kiralama"
                metin="Kurumun enstrümanları, kimde oldukları, alınan depozito ve iade tarihi. Kiradaki keman unutulmaz."
              >
                <ul className="flex flex-col gap-1.5 text-sm">
                  <Satir sol="Keman 3/4" sag="Ela Doğan’da" vurgu />
                  <Satir sol="Depozito" sag="1.500 TL" />
                  <Satir sol="İade" sag="12 Ocak" />
                </ul>
              </Ozellik>
            </div>
          </div>
        </section>

        {/* Gündelik işler */}
        <section className="border-t bg-sidebar/50">
          <div className="mx-auto w-full max-w-6xl px-5 py-20 sm:px-6 md:py-28">
            <div className="max-w-2xl">
              <BolumBasligi>Kurumun gündelik işleri de burada</BolumBasligi>
              <p className="mt-4 text-muted-foreground">
                Kullanmadığınız bölümü kapatırsınız, menünüzden kalkar. Ekran yalnız işinize yarayanı gösterir.
              </p>
            </div>
            <ul className="mt-12 grid gap-x-10 gap-y-9 sm:grid-cols-2 lg:grid-cols-4">
              {GUNDELIK.map((is) => (
                <li key={is.baslik}>
                  <is.icon className="size-5 text-primary-accent" aria-hidden />
                  <h3 className="mt-3 font-semibold">{is.baslik}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{is.metin}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Kurulum */}
        <section id="kurulum" className="scroll-mt-16 border-t">
          <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-5 py-20 sm:px-6 md:py-28 lg:grid-cols-2 lg:gap-16">
            <div>
              <BolumBasligi>Kurulum birkaç soruda biter</BolumBasligi>
              <p className="mt-4 max-w-lg text-muted-foreground">
                Kurumunuzu açtığınızda sihirbaz size nasıl çalıştığınızı sorar ve ekranları cevaplarınıza göre
                hazırlar. Ayarları sonradan istediğiniz zaman değiştirebilirsiniz.
              </p>
              <ol className="mt-8 flex flex-col gap-3">
                {[
                  'Çalışma saatleri ve açık günler',
                  'Öğrencileriniz ve ders türleri',
                  'Ücret ve ödeme şekli',
                  'Devamsızlık, iptal ve telafi kuralları',
                  'Öğretmenler ve hak ediş',
                  'Branşlar, derslikler ve ücretler',
                ].map((adim, i) => (
                  <li key={adim} className="flex items-center gap-3">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-primary-border bg-accent/50 text-sm font-medium text-accent-foreground tabular-nums">
                      {i + 1}
                    </span>
                    <span>{adim}</span>
                  </li>
                ))}
              </ol>
            </div>
            <KurulumDemo />
          </div>
        </section>

        {/* Diğer kurum türleri */}
        <section className="border-t bg-sidebar/50">
          <div className="mx-auto w-full max-w-6xl px-5 py-20 sm:px-6 md:py-24">
            <div className="grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
              <div>
                <BolumBasligi>Başka türden bir kurum mu yönetiyorsunuz?</BolumBasligi>
                <p className="mt-4 text-muted-foreground">
                  DersYap aynı çekirdek üzerinde farklı kurumlara uyar. Kurum türünüzü seçtiğinizde ilgili bölümler
                  açılır ve ekranlar sizin dilinizle konuşur: dershanede sınıf, spor okulunda takım.
                </p>
              </div>
              <ul className="flex flex-wrap content-start gap-2">
                {KURUM_TURLERI.map((tur) => (
                  <li key={tur} className="rounded-full border bg-card px-4 py-2 text-sm shadow-2xs">
                    {tur}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Kapanış */}
        <section className="border-t">
          <div className="mx-auto w-full max-w-6xl px-5 py-20 sm:px-6 md:py-28">
            <div className="max-w-3xl">
              <h2 className="font-display text-4xl leading-[1.02] font-semibold tracking-[-0.035em] text-primary-foreground [font-stretch:92%] md:text-6xl">
                Bu haftanın çizelgesini DersYap’ta kurun
              </h2>
              <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted-foreground">
                14 gün boyunca bütün modüller ücretsiz, kredi kartı istenmez. Fiyatlandırmayı çok yakında burada
                yayınlayacağız.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <ButtonLink href="/kayit" size="lg" className="h-11 border-primary-border px-5 text-base">
                  14 gün ücretsiz deneyin
                </ButtonLink>
                {whatsapp && (
                  <WhatsAppButonu href={whatsapp} className="h-11 px-5 text-base">
                    WhatsApp’tan sorun
                  </WhatsAppButonu>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-5 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-3">
            <Logo kucuk />
            <span>© {new Date().getFullYear()}</span>
          </div>
          <nav className="flex flex-wrap items-center gap-5" aria-label="Alt bilgi">
            <Link href="/giris" className="hover:text-foreground">Giriş yap</Link>
            <Link href="/kayit" className="hover:text-foreground">Kurum hesabı aç</Link>
            {whatsapp && (
              <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="hover:text-foreground">
                WhatsApp
              </a>
            )}
          </nav>
        </div>
      </footer>
    </div>
  )
}

function Logo({ kucuk }: { kucuk?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2 font-semibold text-foreground" aria-label="DersYap ana sayfa">
      <span
        className={cn(
          'flex items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm ring-1 ring-primary-border',
          kucuk ? 'size-6' : 'size-8',
        )}
      >
        <GraduationCap className={kucuk ? 'size-3.5' : 'size-4'} />
      </span>
      <span className={cn('font-display tracking-tight', kucuk ? 'text-sm' : 'text-lg')}>DersYap</span>
    </Link>
  )
}

function BolumBasligi({ children }: { children: ReactNode }) {
  return (
    <h2 className="font-display text-3xl leading-[1.08] font-semibold tracking-[-0.03em] text-primary-foreground [font-stretch:92%] md:text-[2.75rem]">
      {children}
    </h2>
  )
}

function Madde({ children }: { children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span aria-hidden className="mt-2.5 h-px w-4 shrink-0 bg-primary" />
      <span className="leading-relaxed">{children}</span>
    </li>
  )
}

function Ozellik({
  baslik,
  metin,
  className,
  children,
}: {
  baslik: string
  metin: string
  className?: string
  children: ReactNode
}) {
  return (
    <div className={cn('flex flex-col gap-6 p-6 sm:p-8', className)}>
      <div>
        <h3 className="font-display text-xl font-semibold tracking-tight">{baslik}</h3>
        <p className="mt-2 leading-relaxed text-muted-foreground">{metin}</p>
      </div>
      <div className="mt-auto rounded-xl bg-muted/50 p-4">{children}</div>
    </div>
  )
}

function Satir({ sol, sag, vurgu }: { sol: string; sag: string; vurgu?: boolean }) {
  return (
    <li className="flex items-baseline justify-between gap-4">
      <span className="truncate">{sol}</span>
      <span className={cn('shrink-0 text-xs', vurgu ? 'font-medium text-primary-accent' : 'text-muted-foreground')}>{sag}</span>
    </li>
  )
}

function WhatsAppButonu({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-lg border bg-card font-medium shadow-xs transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50',
        className,
      )}
    >
      <MessageCircle className="size-4" aria-hidden />
      {children}
    </a>
  )
}
