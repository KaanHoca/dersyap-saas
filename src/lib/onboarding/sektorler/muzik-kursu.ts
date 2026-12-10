import {
  ayar, bosEtki, cevaplandi, liste, tek,
  type Cevaplar, type Etki, type SektorSihirbazi,
} from '../tanim'
import { calismaSaatleri, calismaSaatleriEtkisi } from '../calisma-saatleri'

/**
 * Müzik kursu kurulum soruları.
 *
 * Öntanımlı cevaplar müzik kursu sektör şablonuna (tenant_types.music_school)
 * yakın tutuldu: kullanıcı hiçbir şeyi değiştirmeden ilerlerse şablondaki
 * modüller açık kalır, yalnız soruların netleştirdiği ayrıntılar uygulanır.
 */

const paketVar = (c: Cevaplar) => liste(c, 'ucret_modeli').some((v) => v === 'paket' || v === 'ders_basi')
const hakEdisVar = (c: Cevaplar) => tek(c, 'hak_edis') === 'evet'
/** Seçilen ödeme yöntemleri (ders başı / saatlik / aylık); öğretmen başına bunlardan biri seçilir. */
export const odemeYontemleri = (c: Cevaplar) => (hakEdisVar(c) ? liste(c, 'odeme_yontemleri') : [])
/** Ders başı ödeme var mı (iptal/gelmeme kuralı yalnız onda anlamlı). */
const dersBazliOdemeVar = (c: Cevaplar) => odemeYontemleri(c).includes('per_session')

function etki(c: Cevaplar): Etki {
  const e = bosEtki()
  calismaSaatleriEtkisi(c, e)

  // --- Öğrenciler ve dersler -------------------------------------------------
  if (cevaplandi(c, 'ogrenci_kitlesi')) {
    const cocuk = liste(c, 'ogrenci_kitlesi').includes('cocuk')
    e.ozellikler['students.guardians'] = cocuk
    e.ozellikler['students.guardian_details'] = cocuk
    if (!cocuk) ayar(e, 'communication', 'recipient', 'student')
    else ayar(e, 'communication', 'recipient', 'guardian')
  }

  if (cevaplandi(c, 'ders_turu')) {
    const t = liste(c, 'ders_turu')
    const grup = t.includes('grup')
    e.ozellikler['academics.private_lessons'] = t.includes('bireysel')
    e.ozellikler['academics.capacity'] = grup
    e.ozellikler['academics.group_dates'] = grup
  }

  // --- Ücret ve ödeme --------------------------------------------------------
  if (cevaplandi(c, 'ucret_modeli')) {
    const m = liste(c, 'ucret_modeli')
    e.moduller.lesson_packages = paketVar(c)
    if (paketVar(c)) e.ozellikler['lesson_packages.pay_per_lesson'] = m.includes('ders_basi')
    e.ozellikler['academics.course_fee'] = m.includes('aylik')
  }
  if (cevaplandi(c, 'taksit')) {
    e.ozellikler['finance.installments'] = tek(c, 'taksit') === 'evet'
  }
  if (paketVar(c) && cevaplandi(c, 'hak_dusme')) {
    const v = tek(c, 'hak_dusme')
    ayar(e, 'lesson_packages', 'no_show_consumes', v === 'ikisi' || v === 'gelmeyince')
    ayar(e, 'lesson_packages', 'late_cancel_consumes', v === 'ikisi')
  }
  if (paketVar(c) && cevaplandi(c, 'paket_suresi')) {
    const gun = Number(tek(c, 'paket_suresi'))
    e.ozellikler['lesson_packages.expiry'] = gun > 0
    if (gun > 0) ayar(e, 'lesson_packages', 'default_validity_days', gun)
  }

  // --- İptal ve telafi -------------------------------------------------------
  if (cevaplandi(c, 'gec_iptal')) {
    e.ozellikler['scheduling.cancellation'] = true
    ayar(e, 'scheduling', 'late_cancel_hours', Number(tek(c, 'gec_iptal')))
  }
  if (cevaplandi(c, 'telafi')) {
    const v = tek(c, 'telafi')
    e.ozellikler['scheduling.makeup'] = v !== 'hayir'
    if (v !== 'hayir') ayar(e, 'scheduling', 'makeup_on_student_cancel', v === 'evet')
  }

  // --- Öğretmenler -----------------------------------------------------------
  if (cevaplandi(c, 'hak_edis')) {
    e.moduller.payroll = hakEdisVar(c)
  }
  if (hakEdisVar(c) && cevaplandi(c, 'odeme_yontemleri')) {
    const yontemler = odemeYontemleri(c)
    // Aylık maaş ayrı bir özellik; yalnız ders başı seçildiyse kapalı kalır.
    e.ozellikler['payroll.rate_types'] = yontemler.includes('monthly')
    // Yeni öğretmende öntanımlı yöntem: seçilenlerin ilki.
    if (yontemler[0]) ayar(e, 'payroll', 'default_rate_type', yontemler[0])
  }
  if (dersBazliOdemeVar(c) && cevaplandi(c, 'ogretmen_iptal_odeme')) {
    const ode = tek(c, 'ogretmen_iptal_odeme') === 'evet'
    ayar(e, 'payroll', 'pay_on_no_show', ode)
    ayar(e, 'payroll', 'pay_on_late_cancel', ode)
  }
  if (cevaplandi(c, 'musaitlik')) {
    e.ozellikler['hr.availability'] = tek(c, 'musaitlik') === 'evet'
  }

  // --- Ek hizmetler ----------------------------------------------------------
  if (cevaplandi(c, 'ek_hizmetler')) {
    const ek = liste(c, 'ek_hizmetler')
    e.moduller.instrument_rental = ek.includes('kiralama')
    e.moduller.events = ek.includes('konser')
    e.moduller.music_progress = ek.includes('gelisim')
    e.moduller.crm = ek.includes('aday')
    e.moduller.portal = ek.includes('portal')
    e.moduller.communication = ek.includes('whatsapp')
  }

  return e
}

export const muzikKursu: SektorSihirbazi = {
  ihtiyaclar: [
    {
      id: 'dersler',
      baslik: 'Öğrenciler ve dersler',
      aciklama: 'Kimlere, nasıl ders verdiğinizi seçin. Ekranlar buna göre sadeleşir.',
      sorular: [
        {
          id: 'ogrenci_kitlesi',
          enAzBir: true,
          baslik: 'Öğrencileriniz kimler?',
          tur: 'coklu',
          varsayilan: ['cocuk', 'yetiskin'],
          secenekler: [
            { value: 'cocuk', label: 'Çocuk ve gençler', aciklama: 'Veli bilgisi tutulur, bildirimler veliye gider.' },
            { value: 'yetiskin', label: 'Yetişkinler', aciklama: 'Öğrenci kendi adına kayıt olur.' },
          ],
        },
        {
          id: 'ders_turu',
          enAzBir: true,
          baslik: 'Hangi tür dersler veriyorsunuz?',
          tur: 'coklu',
          varsayilan: ['bireysel'],
          secenekler: [
            { value: 'bireysel', label: 'Bireysel ders', aciklama: 'Bir öğretmen, bir öğrenci; her öğrencinin kendi ders saati.' },
            { value: 'grup', label: 'Grup dersi', aciklama: 'Kontenjanlı gruplar, dönem başlangıç ve bitiş tarihleri.' },
          ],
        },
      ],
    },
    calismaSaatleri,
    {
      id: 'ucret',
      baslik: 'Ücret ve ödeme',
      aciklama: 'Öğrencilerden ücreti nasıl aldığınızı seçin.',
      sorular: [
        {
          id: 'ucret_modeli',
          enAzBir: true,
          baslik: 'Ders ücretini nasıl alıyorsunuz?',
          aciklama: 'Birden fazla seçebilirsiniz.',
          tur: 'coklu',
          varsayilan: ['paket'],
          secenekler: [
            { value: 'paket', label: 'Ders paketi', aciklama: 'Ör. 4 ya da 8 derslik paket; her derste paketten bir hak düşer.' },
            { value: 'aylik', label: 'Aylık sabit ücret', aciklama: 'Her ay aynı ücret, ders sayısından bağımsız.' },
            { value: 'ders_basi', label: 'Her ders ayrı ücret', aciklama: 'Gelinen her ders için ayrı ücret.' },
          ],
        },
        {
          id: 'taksit',
          baslik: 'Taksitli ödeme alıyor musunuz?',
          tur: 'tek',
          varsayilan: 'evet',
          secenekler: [
            { value: 'evet', label: 'Evet', aciklama: 'Ödeme planı taksitlere bölünür, gecikenler takip edilir.' },
            { value: 'hayir', label: 'Hayır, peşin', aciklama: 'Her satış tek ödeme.' },
          ],
        },
        {
          id: 'hak_dusme',
          baslik: 'Öğrenci derse gelmezse paketten ders düşsün mü?',
          tur: 'tek',
          varsayilan: 'ikisi',
          kosul: paketVar,
          secenekler: [
            { value: 'ikisi', label: 'Haber vermeden gelmezse de, geç iptal ederse de düşsün' },
            { value: 'gelmeyince', label: 'Yalnız haber vermeden gelmezse düşsün' },
            { value: 'hicbiri', label: 'Düşmesin' },
          ],
        },
        {
          id: 'paket_suresi',
          baslik: 'Paketlerin bir kullanım süresi var mı?',
          tur: 'tek',
          varsayilan: '60',
          kosul: paketVar,
          secenekler: [
            { value: '30', label: '30 gün' },
            { value: '60', label: '60 gün' },
            { value: '90', label: '90 gün' },
            { value: '0', label: 'Süresiz' },
          ],
        },
      ],
    },
    {
      id: 'iptal',
      baslik: 'İptal ve telafi',
      aciklama: 'Ders iptallerinde uyguladığınız kuralları seçin.',
      sorular: [
        {
          id: 'gec_iptal',
          baslik: 'Dersten ne kadar önce iptal edilmezse “geç iptal” sayılır?',
          tur: 'tek',
          varsayilan: '24',
          secenekler: [
            { value: '6', label: '6 saat' },
            { value: '12', label: '12 saat' },
            { value: '24', label: '24 saat' },
            { value: '48', label: '48 saat' },
          ],
        },
        {
          id: 'telafi',
          baslik: 'Telafi dersi veriyor musunuz?',
          tur: 'tek',
          varsayilan: 'evet',
          secenekler: [
            { value: 'evet', label: 'Evet', aciklama: 'Zamanında iptal eden öğrenci ve kurumun iptal ettiği dersler için.' },
            { value: 'kurum', label: 'Yalnız kurumun iptal ettiği derslerde' },
            { value: 'hayir', label: 'Hayır' },
          ],
        },
      ],
    },
    {
      id: 'ogretmen-odemeleri',
      baslik: 'Öğretmen ödemeleri',
      aciklama: 'Öğretmenlerinize nasıl ödeme yaptığınızı seçin; hak ediş buna göre hesaplanır. Öğretmenleri birkaç adım sonra ekleyeceksiniz.',
      sorular: [
        {
          id: 'hak_edis',
          baslik: 'Öğretmen ödemelerini (hak ediş) DersYap’ta hesaplamak ister misiniz?',
          tur: 'tek',
          varsayilan: 'evet',
          secenekler: [
            { value: 'evet', label: 'Evet', aciklama: 'Verilen derslere ve ücret türüne göre her öğretmenin hak edişi hesaplanır.' },
            { value: 'hayir', label: 'Hayır, ödemeleri başka yerde takip ediyorum' },
          ],
        },
        {
          id: 'odeme_yontemleri',
          baslik: 'Öğretmenlerinize hangi yöntemlerle ödeme yapıyorsunuz?',
          aciklama: 'Öğretmenleriniz farklı yöntemlerle çalışıyorsa hepsini seçin; her öğretmenin yöntemini eklerken belirleyeceksiniz.',
          tur: 'coklu',
          enAzBir: true,
          varsayilan: ['per_session'],
          kosul: hakEdisVar,
          secenekler: [
            {
              value: 'per_session',
              label: 'Ders başı',
              aciklama: 'Verilen her ders için ücret: ay içinde 40 ders verdiyse 40 dersin ücretini alır. Farklı ders sürelerine farklı ücret tanımlanabilir.',
            },
            { value: 'monthly', label: 'Aylık maaş', aciklama: 'Ders sayısından bağımsız sabit maaş.' },
          ],
        },
        {
          id: 'ogretmen_iptal_odeme',
          baslik: 'Öğrenci dersi geç iptal ettiğinde ya da haber vermeden gelmediğinde öğretmene ödeme yapılır mı?',
          aciklama:
            'Geç iptal: “İptal ve telafi” adımında seçtiğiniz süreden daha az kala yapılan iptal. Zamanında iptal edilen ders yapılmadığı için öğretmene ödenmez.',
          tur: 'tek',
          varsayilan: 'evet',
          kosul: dersBazliOdemeVar,
          secenekler: [
            { value: 'evet', label: 'Evet, ödenir', aciklama: 'Öğretmen o saati ayırdı; ders yapılmış gibi hak edişe eklenir.' },
            { value: 'hayir', label: 'Hayır, ödenmez', aciklama: 'Yalnız gerçekten yapılan dersler ödenir.' },
          ],
        },
        {
          id: 'musaitlik',
          baslik: 'Öğretmenlerin müsait olduğu saatleri takip etmek ister misiniz?',
          tur: 'tek',
          varsayilan: 'evet',
          secenekler: [
            { value: 'evet', label: 'Evet', aciklama: 'Ders programı yaparken müsait olmayan saatler uyarılır.' },
            { value: 'hayir', label: 'Hayır' },
          ],
        },
      ],
    },
    {
      id: 'ek-hizmetler',
      baslik: 'Ek hizmetler',
      aciklama: 'Kullanmak istediklerinizi seçin. Seçmedikleriniz menüde görünmez; sonradan açabilirsiniz.',
      sorular: [
        {
          id: 'ek_hizmetler',
          baslik: 'Hangilerine ihtiyacınız var?',
          tur: 'coklu',
          varsayilan: ['kiralama', 'konser', 'gelisim', 'whatsapp'],
          secenekler: [
            { value: 'whatsapp', label: 'Veliye WhatsApp mesajları', aciklama: 'Duyuru, ders hatırlatma ve ödeme mesajları.' },
            { value: 'gelisim', label: 'Gelişim takibi', aciklama: 'Seviye, repertuvar ve müzik sınavları.' },
            { value: 'konser', label: 'Konser ve etkinlikler', aciklama: 'Öğrenci konserleri ve sahne programı.' },
            { value: 'kiralama', label: 'Enstrüman kiralama', aciklama: 'Kiraya verilen enstrümanlar, depozito ve kira ücreti.' },
            { value: 'aday', label: 'Ön kayıt ve deneme dersi', aciklama: 'Arayan adayları ve deneme derslerini takip.' },
            { value: 'portal', label: 'Veli ve öğrenci portalı', aciklama: 'Veliler ders programını ve ödemelerini görür.' },
          ],
        },
      ],
    },
  ],
  etki,
  oneriler: {
    branslar: ['Piyano', 'Gitar', 'Keman', 'Bateri', 'Şan', 'Bağlama', 'Flüt', 'Çello', 'Ukulele', 'Bas Gitar', 'Solfej', 'Bale', 'Resim'],
    derslikler: ['Piyano Odası', 'Gitar Odası', 'Bateri Odası', 'Stüdyo', 'Grup Salonu', 'Bale Salonu', 'Resim Atölyesi'],
    paketler: [
      { name: '4 Derslik Paket', lessonCount: 4, sessionMinutes: 45 },
      { name: '8 Derslik Paket', lessonCount: 8, sessionMinutes: 45 },
    ],
  },
}
