import type { Metadata } from 'next'
import Image, { type StaticImageData } from 'next/image'
import Link from 'next/link'
import type { ReactNode } from 'react'
import {
  ArrowDown,
  BarChart3,
  CalendarOff,
  Check,
  GraduationCap,
  KeyRound,
  ListPlus,
  Megaphone,
  MessageCircle,
  MoveRight,
  PauseCircle,
  RotateCcw,
  UserPlus,
  Users,
} from 'lucide-react'

import { CanliAkis } from '@/components/tanitim/canli-akis'
import { OdemeDemo } from '@/components/tanitim/odeme-demo'
import { Vitrin } from '@/components/tanitim/vitrin'
import { KurulumDemo } from '@/components/tanitim/kurulum-demo'
import { baslikYaziTipi } from '@/components/tanitim/yazi-tipi'
import { ButtonLink } from '@/components/ui/button-link'
import { whatsappBaglantisi } from '@/lib/iletisim'
import { cn } from '@/lib/utils'
import { DersYapLogo } from '@/components/marka/dersyap-logo'
import gitarDersi from '../../public/tanitim/gitar-dersi.jpg'
import ogretmenYoklama from '../../public/tanitim/ogretmen-yoklama.jpg'
import piyanoDersi from '../../public/tanitim/piyano-dersi.jpg'
import resimAtolyesi from '../../public/tanitim/resim-atolyesi.jpg'
import veliTelefon from '../../public/tanitim/veli-telefon.jpg'
import yoneticiBilgisayar from '../../public/tanitim/yonetici-bilgisayar.jpg'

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
      'Öğretmen kendi hesabıyla girer, yalnız kendi çizelgesini görür ve yoklamayı dersin sonunda alır. İptal edilen ders, kurallarınıza göre telafi listesine düşer.',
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
      'Ay sonunda her öğretmenin verdiği dersler ve ücret türüne (ders başı ya da aylık maaş) göre hak edişi hesaplanmış olur.',
  },
]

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
    metin: 'İptal edilen dersler telafi listesinde bekler; öğrencinin iptalinde telafi hakkı doğup doğmayacağını kurallarınız belirler.',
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
  {
    icon: PauseCircle,
    baslik: 'Kayıt dondurma',
    metin: 'Öğrenci ara verdiğinde kaydını tarih aralığıyla dondurun; o aralıktaki dersleri çizelgeden kalkar, sonraki dersleri yerinde durur.',
  },
  {
    icon: MoveRight,
    baslik: 'Ders saati değişikliği',
    metin: 'Bireysel dersi çizelgede yeni saatine sürükleyin; gelecek haftalar güncellenir, çakışan tarihler size bildirilir.',
  },
  {
    icon: ListPlus,
    baslik: 'Size özel öğrenci alanları',
    metin: 'Enstrümanı var mı, hangi okula gidiyor, hedefi ne: kursunuza özgü bilgileri kendi tanımladığınız alanlarda tutun.',
  },
  {
    icon: Users,
    baslik: 'Grup ve bireysel dersler',
    metin: 'Koro, atölye ya da birebir ders: grup ve bireysel dersler aynı çizelgede, aynı yoklama ve hesap düzeninde.',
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
    <div className={cn(baslikYaziTipi.variable, 'flex min-h-svh flex-col font-tanitim-govde')}>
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
          <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,11fr)_minmax(0,10fr)] lg:gap-14">
            <div>
              <p className="text-sm font-medium text-primary-accent">Müzik ve sanat kursları için</p>
              <h1 className="mt-4 font-display text-[2.75rem] leading-[0.98] font-semibold tracking-[-0.035em] text-primary-foreground sm:text-6xl lg:text-[4.25rem]">
                Kursunuzun haftası tek çizelgede
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">
                Öğretmenlerinizin elle tuttuğu haftalık ders tablosu burada kendini hesaplıyor: yoklama alındıkça ders
                veli hesabına yazılır, ödeme gelince kapanır, ay sonunda öğretmen hak edişi hazırdır.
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
                <a
                  href="#ekranlar"
                  className="inline-flex h-11 items-center gap-1.5 rounded-lg px-3 text-base font-medium text-primary-accent outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50"
                >
                  Ekranları deneyin
                  <ArrowDown className="size-4" aria-hidden />
                </a>
              </div>
              <p className="mt-3 text-sm text-muted-foreground">
                Kredi kartı istenmez. Deneme süresince bütün modüller açık.
              </p>
            </div>

            {/* Kurs yöneticisi + üzerinde uygulamada gün içinde olanlar (belirip kaybolan bildirimler) */}
            <div className="relative mx-auto w-full max-w-xl lg:max-w-none">
              <Fotograf
                src={yoneticiBilgisayar}
                alt="Müzik ve sanat kursunun ofisinde dizüstü bilgisayarına bakıp gülümseyen kurs yöneticisi"
                sizes="(min-width: 1024px) 520px, 92vw"
                className="aspect-[4/3.4]"
                gorselSinif="object-[70%_center]"
                preload
              />
              <CanliAkis />
            </div>
          </div>

        </section>

        {/* Uygulamanın içinden: kaydırmalı ekran vitrini (şerit tam genişlikte) */}
        <section id="ekranlar" aria-label="Uygulamanın ekranları" className="-mt-4 scroll-mt-20 pb-20 md:-mt-8 md:pb-28">
          <Vitrin />
        </section>

        {/* Bir dersin yolculuğu */}
        <section id="yolculuk" className="scroll-mt-16 border-t">
          <div className="mx-auto grid w-full max-w-6xl gap-12 px-5 py-20 sm:px-6 md:py-28 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <BolumBasligi>Bir ders, baştan sona</BolumBasligi>
              <p className="mt-4 max-w-md text-muted-foreground">
                Deneme dersine gelen bir öğrencinin ilk telefondan öğretmen maaşına kadar izlediği yol. Her adım bir
                öncekinden beslenir; aynı bilgiyi iki kez girmezsiniz.
              </p>
              <Fotograf
                src={piyanoDersi}
                alt="Piyano öğretmeni, yanında çalan öğrencisine notadaki yeri gösteriyor"
                sizes="(min-width: 1024px) 420px, 92vw"
                className="mt-10 aspect-[3/2] max-w-md"
              />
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

        {/* Ders hesabı: bir dersin parasının yolu + veli ödeme örneği */}
        <section id="ders-hesabi" className="scroll-mt-16 border-t">
          <div className="mx-auto w-full max-w-6xl px-5 py-20 sm:px-6 md:py-28">
            <div className="grid gap-6 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:items-end lg:gap-16">
              <div>
                <p className="text-sm font-medium text-primary-accent">Ders başı ödeme</p>
                <div className="mt-3">
                  <BolumBasligi>Her ders, yapıldığı gün hesapta</BolumBasligi>
                </div>
              </div>
              <p className="text-lg leading-relaxed text-muted-foreground">
                Her ders, yoklaması alındığı gün veli hesabına yazılır. Kimse ay sonunda defter karıştırmaz: kim ne
                kadar borçlu, kim önden ödedi, öğretmene ne kadar ödenecek, hepsi o gün belli.
              </p>
            </div>

            {/* Bir dersin parası üç adımda */}
            <ol className="mt-14 grid gap-6 md:grid-cols-3">
              <AdimKarti no={1} baslik="Öğretmen yoklamayı alır" metin="Ders bitince telefonundan “geldi” der. Haber vermeden gelmeyenin dersinin yazılıp yazılmayacağını kurum seçer.">
                <div className="relative h-full overflow-hidden rounded-xl">
                  <Image
                    src={ogretmenYoklama}
                    alt="Ders sonunda telefonundan yoklama alan keman öğretmeni"
                    sizes="(min-width: 768px) 340px, 92vw"
                    placeholder="blur"
                    fill
                    className="object-cover"
                  />
                  <span className="absolute bottom-3 left-3 flex items-center gap-2 rounded-xl bg-card/95 px-3 py-2 text-xs shadow-sm">
                    <Check className="size-3.5 text-emerald-600" strokeWidth={2.5} aria-hidden />
                    <span>
                      <span className="font-medium">Nehir Aksoy</span> geldi
                    </span>
                  </span>
                </div>
              </AdimKarti>

              <AdimKarti no={2} baslik="Ders veli hesabına yazılır" metin="O günkü ücretiyle, sözleşme açmadan. Veli ödedikçe hesap kendiliğinden kapanır.">
                <ul className="flex h-full flex-col justify-center gap-2 rounded-xl p-4 text-sm neu-inset-sm">
                  <Satir sol="16 Ara · Şan dersi" sag="₺800" />
                  <Satir sol="23 Ara · Şan dersi" sag="₺800" />
                  <li className="mt-1 flex items-center justify-between border-t border-border/60 pt-2.5">
                    <span className="font-medium">Nehir’in hesabı</span>
                    <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-medium text-destructive">2 ders borç</span>
                  </li>
                </ul>
              </AdimKarti>

              <AdimKarti no={3} baslik="Ay sonu hak ediş hazır" metin="Yoklaması alınan her ders öğretmenin ders başı ücretiyle hak edişine eklenir; ay sonunda hesap çıkarmanız gerekmez.">
                <ul className="flex h-full flex-col justify-center gap-2 rounded-xl p-4 text-sm neu-inset-sm">
                  <Satir sol="Selin Arıkan · Aralık" sag="18 ders" />
                  <Satir sol="Ders başı ücret" sag="₺400" />
                  <li className="mt-1 flex items-baseline justify-between border-t border-border/60 pt-2.5">
                    <span className="font-medium">Hak ediş</span>
                    <span className="font-display text-xl font-semibold tabular-nums text-primary-accent">₺7.200</span>
                  </li>
                </ul>
              </AdimKarti>
            </ol>

            {/* Veli nasıl öder */}
            <div className="mt-16 grid gap-10 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:items-center lg:gap-14">
              <div>
                <h3 className="font-display text-2xl font-semibold tracking-tight">Ödeme ve takip kolaylığı</h3>
                <p className="mt-3 leading-relaxed text-muted-foreground">
                  Veli o dersi, birikmiş borcun tamamını ya da gelecek dersleri önden öder; siz ödemeyi kaydedersiniz.
                  Ödeme en eski dersten başlayarak kapatır, artanı peşin olarak bekler. Kimin borçlu, kimin peşin
                  olduğu tahsilat ekranında her an görünür.
                </p>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  Paketle çalışıyorsanız her derste paketten bir hak düşer, kalan hak öğrenci kartında görünür.
                </p>
              </div>
              <OdemeDemo />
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

            <div className="mt-12 grid gap-6 sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
              <Fotograf
                src={resimAtolyesi}
                alt="Resim atölyesinde şövalelerin başında çalışan öğrenciler ve tuvale eğilip yorum yapan öğretmen"
                sizes="(min-width: 1152px) 660px, (min-width: 640px) 58vw, 92vw"
                className="aspect-[3/2]"
              />
              <Fotograf
                src={gitarDersi}
                alt="Gitar öğretmeni karşısındaki öğrencisine akor pozisyonunu gösteriyor"
                sizes="(min-width: 1152px) 440px, (min-width: 640px) 38vw, 92vw"
                className="aspect-[3/2] sm:aspect-auto sm:h-full"
                gorselSinif="object-[60%_center]"
              />
            </div>

            <div className="mt-12 grid gap-6 md:grid-cols-2">
              <Ozellik
                baslik="Ders paketleri"
                metin="4 ya da 8 derslik paketler tanımlayın; her derste paketten bir hak düşer. Haber vermeden gelmeyen ya da geç iptal eden öğrencide hak düşsün mü, kuralı siz koyarsınız."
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
        <section className="border-t">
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
                Kurumunuzu açtığınızda sihirbaz önce nasıl çalıştığınızı sorar ve ekranları cevaplarınıza göre
                hazırlar. Sonra bölüm, oda, öğretmen ve ücretlerinizi eklersiniz; bu kayıtları atlayıp sonra panelden de
                girebilirsiniz. Ayarları istediğiniz zaman değiştirebilirsiniz.
              </p>
              <KurulumListesi
                baslik="Önce birkaç soru"
                baslangic={1}
                adimlar={[
                  'Öğrenciler ve dersler',
                  'Çalışma saatleri',
                  'Ücret ve ödeme',
                  'İptal ve telafi',
                  'Öğretmen ödemeleri',
                  'Ek hizmetler',
                ]}
              />
              <KurulumListesi
                baslik="Sonra kayıtlar (isterseniz atlayın)"
                baslangic={7}
                adimlar={['Bölümler', 'Odalar ve stüdyolar', 'Öğretmenler', 'Ücretler']}
              />
            </div>
            <KurulumDemo />
          </div>
        </section>

        {/* Diğer kurum türleri */}
        <section className="border-t">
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
                  <li key={tur} className="rounded-full bg-card px-4 py-2 text-sm shadow-xs">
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
            <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)] lg:gap-16">
            <div>
              <h2 className="font-display text-4xl leading-[1.02] font-semibold tracking-[-0.035em] text-primary-foreground md:text-6xl">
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

            <div className="relative mx-auto w-full max-w-sm">
              <Fotograf
                src={veliTelefon}
                alt="Mutfakta telefonuna bakıp gülümseyen veli; arkadaki masada ukulele ve resim defteri"
                sizes="(min-width: 1024px) 380px, 80vw"
                className="aspect-[4/5]"
              />
              <YuzenKart className="-bottom-5 -left-4 sm:-left-8" gecikme={0}>
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/20 text-primary-accent">
                  <Check className="size-4" strokeWidth={2.5} aria-hidden />
                </span>
                <span className="flex flex-col">
                  <span className="text-sm font-medium">Aralık hesabı kapandı</span>
                  <span className="text-xs text-muted-foreground">4 ders yapıldı, 4 ders ödendi</span>
                </span>
              </YuzenKart>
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
    <Link href="/" className="flex items-center gap-2.5 font-semibold text-foreground" aria-label="DersYap ana sayfa">
      <DersYapLogo className={kucuk ? 'h-5' : 'h-7'} />
      <span className={cn('font-display tracking-tight', kucuk ? 'text-sm' : 'text-lg')}>DersYap</span>
    </Link>
  )
}

/** Nömorfik çerçeveli fotoğraf: kart renginde ince kenar, içte yuvarlatılmış görsel. */
function Fotograf({
  src,
  alt,
  sizes,
  className,
  gorselSinif,
  preload,
}: {
  src: StaticImageData
  alt: string
  sizes: string
  className?: string
  gorselSinif?: string
  preload?: boolean
}) {
  return (
    <div className={cn('relative w-full rounded-[1.75rem] bg-card p-2 shadow-xl', className)}>
      <div className="relative size-full overflow-hidden rounded-[1.35rem]">
        <Image
          src={src}
          alt={alt}
          sizes={sizes}
          placeholder="blur"
          preload={preload}
          fill
          className={cn('object-cover', gorselSinif)}
        />
      </div>
    </div>
  )
}

/** Fotoğrafın üzerine taşan, uygulamadan bir anı gösteren küçük kart. */
function YuzenKart({ className, gecikme, children }: { className?: string; gecikme: number; children: ReactNode }) {
  return (
    <div
      style={{ animationDelay: `${gecikme}ms` }}
      className={cn(
        'absolute flex items-center gap-3 rounded-2xl bg-card px-4 py-3 shadow-lg',
        'animate-in fade-in-0 slide-in-from-bottom-2 fill-mode-backwards duration-700 motion-reduce:animate-none',
        className,
      )}
    >
      {children}
    </div>
  )
}

/** Kurulum bölümündeki numaralı adım listesi; numaralar sihirbazdaki sırayla aynı. */
function KurulumListesi({ baslik, baslangic, adimlar }: { baslik: string; baslangic: number; adimlar: string[] }) {
  return (
    <div className="mt-8">
      <p className="text-sm font-medium text-muted-foreground">{baslik}</p>
      <ol className="mt-3 grid gap-3 sm:grid-cols-2" start={baslangic}>
        {adimlar.map((adim, i) => (
          <li key={adim} className="flex items-center gap-3">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-primary-border bg-accent/50 text-sm font-medium text-accent-foreground tabular-nums">
              {baslangic + i}
            </span>
            <span>{adim}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}

/** "Ders başı ödeme" bölümündeki numaralı adım: üstte görsel ya da küçük ekran, altta açıklama. */
function AdimKarti({ no, baslik, metin, children }: { no: number; baslik: string; metin: string; children: ReactNode }) {
  return (
    <li className="flex flex-col gap-5 rounded-3xl bg-card p-3 pb-6 shadow-md">
      <div className="h-48">{children}</div>
      <div className="px-3">
        <p className="font-display text-sm font-semibold text-primary-accent tabular-nums">{no}. adım</p>
        <h3 className="mt-1 font-display text-xl font-semibold tracking-tight">{baslik}</h3>
        <p className="mt-2 leading-relaxed text-muted-foreground">{metin}</p>
      </div>
    </li>
  )
}

function BolumBasligi({ children }: { children: ReactNode }) {
  return (
    <h2 className="font-display text-3xl leading-[1.08] font-semibold tracking-[-0.03em] text-primary-foreground md:text-[2.75rem]">
      {children}
    </h2>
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
    <div className={cn('flex flex-col gap-6 rounded-2xl bg-card p-6 shadow-md sm:p-8', className)}>
      <div>
        <h3 className="font-display text-xl font-semibold tracking-tight">{baslik}</h3>
        <p className="mt-2 leading-relaxed text-muted-foreground">{metin}</p>
      </div>
      <div className="mt-auto rounded-xl neu-inset-sm p-4">{children}</div>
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
        'inline-flex items-center justify-center gap-2 rounded-lg bg-card font-medium shadow-sm transition-all outline-none hover:text-primary-accent active:neu-inset-sm focus-visible:ring-3 focus-visible:ring-ring/50',
        className,
      )}
    >
      <MessageCircle className="size-4" aria-hidden />
      {children}
    </a>
  )
}
