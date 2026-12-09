# Bireysel Ders Veren Müzik Okulu — Eksik Analizi

_Tarih: 2026-11-05 · Dal: `gelistirme` · Kapsam: yalnızca analiz, kod değişikliği yok._

## 1. Kısa özet

- **Çekirdek, bireysel dersi kaldırabilecek durumda; ama her şey gruptan geçiyor.**
  Ders (`sessions`), haftalık kural (`session_series`) ve yoklama
  (`initialize_attendance`) zorunlu olarak bir `class_group`'a bağlı; grup da
  zorunlu olarak bir `course`'a bağlı. Bugün birebir ders ancak "tek kişilik
  grup" açılarak yapılabiliyor: program → grup → öğrenci kaydı → haftalık kural
  → ders üret. Öğrenci başına beş ekran adımı demek.
- **Şemada hazır olup ekranı olmayan çok şey var.** İptal (`cancelled_at`,
  `cancel_reason`), erteleme (`status = 'postponed'`), telafi (`is_makeup`,
  `makeup_of_session_id`), ders notu (`topic`, `notes`), derslik donanımı
  (`classrooms.equipment`), kayıt dondurma (`enrollments.status = 'frozen'`),
  özel alanlar (`custom_field_definitions`) ve kurum tatilleri (`holidays`)
  tabloda duruyor; hiçbirinin arayüzü ya da server action'ı yok.
- **Oda ve öğretmen çakışması veritabanında sağlam** (gist exclusion
  kısıtları). Öğrenci çakışması (aynı öğrencinin aynı saatte iki dersi) hiç
  denetlenmiyor.
- **Para tarafında en büyük boşluk ders paketi / kalan ders hakkı.**
  Sözleşme (`fee_contracts`) tutar + taksit tutuyor; derslerle hiçbir bağı yok.
  "8 derslik paket, 3 hakkı kaldı" bugün hiçbir yerde hesaplanamıyor.
- **Hakediş tek oranlı.** `payroll_rates` personel başına tek satır
  (`unique (tenant_id, staff_id)`); 30/45/60 dakikalık derse ya da enstrümana
  göre farklı ücret, "öğrenci gelmedi / geç iptal etti ama öğretmene ödenir"
  kuralı yok.
- **Veli bilgilendirmesi sıfır.** `communication` modülü katalogda ve menüde
  var (`/duyurular`) ama rota, şema ve SMS/e-posta altyapısı yok. Portal da yok.
- **Müziğe özgü ihtiyaçların (seviye geçmişi, repertuvar, müzik sınavı,
  konser/resital, enstrüman envanteri) hiçbiri yok.** Mevcut sınav modülü
  doğru/yanlış/net mantığıyla (TYT/LGS) kurulu; müzik sınavına uymuyor.

**Önerilen yön:** `sessions.class_group_id`'yi nullable yapmak yerine grubu
"kayıt kabı" olarak koruyup `class_groups`'a bir **tür** (`group` /
`private`) eklemek ve bireysel dersi tek adımlı bir sihirbaz + RPC ile
kurmak. Böylece takvim, yoklama, hakediş, portal RLS'i ve çakışma kısıtları
olduğu gibi çalışmaya devam eder; ikili/üçlü "küçük grup" dersi de aynı
mekanizmayla gelir. Ayrıntısı bölüm 3'te.

## 2. İncelenen yerler

- Migration'lar: `20260820100700_academics.sql`, `20260820100800_scheduling.sql`,
  `20260820100900_scheduling_functions.sql`, `20260820101000_academics_scheduling_rls.sql`,
  `20260820101700_finance.sql`, `20260820101800_finance_rls.sql`,
  `20260820101900_exams.sql`, `20260820100500_people.sql`,
  `20260820100300_core_catalog.sql` (kurum tipleri ve terminoloji),
  `20260821090700_payroll.sql`, `20260821092000_payroll_include_scheduled.sql`,
  `20261025091000_module_features.sql`.
- Kod: `src/lib/modules/{registry,features,settings}.ts`; `src/app/[tenant]/`
  altında `gruplar`, `gruplar/[grupId]/program`, `takvim`, `yoklama`,
  `sozlesmeler`, `tahsilat`, `hakedis`, `programlar`, `derslikler`, `ogrenciler`.

### Gruba bağlı varsayımlar (⚠ ile işaretli)

| # | Varsayım | Yer |
|---|---|---|
| G1 | Ders zorunlu olarak bir gruba bağlı | `sessions.class_group_id not null` — `20260820100800_scheduling.sql:86` |
| G2 | Haftalık kural zorunlu olarak bir gruba bağlı | `session_series.class_group_id not null` — aynı dosya `:49` |
| G3 | Grup zorunlu olarak bir programa bağlı | `class_groups.course_id not null` — `20260820100700_academics.sql:104`; formda da zorunlu (`gruplar/actions.ts:31`) |
| G4 | Ders üretimi grup bazında, kayıtla ilgilenmez | `generate_sessions_for_group` — öğrencisi olmayan gruba da ders üretir; varsayılan aralık 16 hafta (`scheduling_functions.sql:96`) |
| G5 | Yoklama listesi grubun kayıtlarından gelir | `initialize_attendance` — kayıtlar üzerinden |
| G6 | Veli/öğrenci portalı dersi grup kaydı üzerinden görür | `sessions_select_portal` politikası |
| G7 | Öğrenci gruptan çıkınca gelecekteki dersler durur sanılır, ama durmaz | `kayitKaldir` yalnızca kaydı `left` yapar; dersler grupta kalır |
| G8 | Kural silinince gelecekteki dersler durmaz | `seriSil` yalnızca `is_active = false` yapar; üretilmiş dersler takvimde kalır |
| G9 | Doluluk raporu grup kontenjanı üzerinden | `get_reports_summary` (`20260820102000_reports.sql`) |
| G10 | Ödev gruba/branşa verilir | `assignments.class_group_id` |

Bireysel ders için G1–G6 "tek kişilik grup" modelinde sorun çıkarmaz.
**G7 ve G8 bugün de hata**; bireysel derste her öğrenci değişikliği bir grubu
etkilediği için çok daha sık görünür olur.

## 3. Mimari karar: bireysel ders nasıl modellenmeli?

| Seçenek | Ne değişir | Artı | Eksi |
|---|---|---|---|
| **A. Tek kişilik grup + tür alanı (önerilen)** | `class_groups.group_type ('group','private')`, `course_id`'yi bireyselde otomatik doldurmak, tek RPC'lik sihirbaz | Takvim, yoklama, hakediş, RLS, çakışma kısıtları, portal politikası aynen çalışır. İkili/üçlü küçük grup dersi bedava gelir. Migration küçük. | Grup tablosunda yüzlerce tek kişilik satır olur; "Sınıf ve Gruplar" ekranı türe göre filtrelenmeli. |
| B. Dersi gruptan ayırmak | `sessions.class_group_id` nullable, `sessions.student_id` ekle; `session_series` için aynısı | Kavramsal olarak daha temiz | RLS (portal), `initialize_attendance`, `generate_sessions_for_group`, takvim/yoklama sorguları, hakediş, raporlar hep iki yollu olur. Kural #2'deki türden RLS hataları için geniş yüzey. |

**Öneri: A.** Grup, öğrenci + öğretmen + enstrüman + program eşleşmesinin
kabı olur (zaten `course.subject_id` = enstrüman, `primary_teacher_id` =
öğretmen, `classroom_id` = varsayılan oda). Ekranda "grup" kelimesi
bireysel kayıtta hiç görünmez; terminoloji ve ayrı bir "Bireysel Dersler"
listesi bunu saklar.

**Modül mü, özellik mi, ayar mı? Genel ilke:**
- Kendi tablosu, ekranı ve izni olup ayrı satılabilecek şey → **yeni modül**
  (eklenti).
- Mevcut ekranlara alan/eylem ekleyen, kurumun açıp kapatacağı şey →
  **özellik** (`module_features` satırı + `FEATURES` anahtarı + `hasFeature`).
- Davranışın sayısal/seçimli eşiği → **ayar** (`MODULE_SETTINGS` satırı +
  `moduleSetting`).
- Sektörün hazır gelmesi → **kurum tipi şablonu** (`tenant_types`:
  varsayılan modül + terminoloji; ileride varsayılan özellik/ayar).

## 4. İhtiyaç tablosu

Büyüklük: **S** ≈ 1 gün · **M** ≈ 2–4 gün · **L** ≈ 1 hafta ve üzeri
(migration + RLS + ekran + action + test dahil).

### 4.1 Eşleşme, program ve takvim

| İhtiyaç | Durum | Eksik | Önerilen çözüm | Büyüklük |
|---|---|---|---|---|
| Öğrenci–öğretmen–enstrüman eşleşmesi | **Kısmen var** ⚠G3 | Eşleşme yalnızca program (enstrüman) → grup (öğretmen) → kayıt zinciriyle kurulabiliyor; öğrenci başına program+grup açmak gerekiyor. Öğrenci detayında "hangi enstrüman, hangi öğretmen" tek satırda görünmüyor. | **Özellik** `academics.private_lessons`: `class_groups.group_type` kolonu; "Bireysel Ders Kaydı" sihirbazı (öğrenci, enstrüman, öğretmen, süre, gün/saat, oda, başlangıç) → tek `create_private_enrollment` RPC'si grup + kayıt + kural + dersleri birlikte oluşturur. `gruplar` listesinde türe göre filtre; `ogrenciler/[ogrenciId]` sayfasında "Dersleri" kartı. | M |
| Haftalık sabit saat | **Kısmen var** ⚠G4 | `session_series` ile var, ama dersler elle "Ders üret" butonuyla ve en fazla grup bitişine / 16 haftaya kadar üretiliyor. Bitiş tarihi olmayan sürekli öğrencinin dersleri bir gün biter. Saat değişikliği (Salı → Perşembe) için kural silinince eski gelecek dersler kalıyor (G8). | Ayarlı ileri üretim: `scheduling` **ayarı** `rolling_weeks` (ör. 8 hafta) + pg_cron ile gecelik `extend_series_sessions()`; `seriSil` / yeni "Saat değiştir" eylemi, verilen tarihten sonraki planlı dersleri iptal edip yeni kuraldan üretir. | M |
| Tekil ders işlemleri (taşıma, öğretmen/oda değiştirme, tek seferlik ek ders) | **Yok** | Şema hazır, ama ders düzenleme/ekleme action'ı yok; takvim salt okunur. `scheduling.session.manage` izni ("ders ekleme, erteleme, iptal ve telafi") yalnızca haftalık kural ekranını açıyor; tekil derse dokunan bir eylem yok. | `takvim`'e ders detay paneli + `dersGuncelle`, `dersEkle` action'ları (çakışma hatasını Türkçe mesaja çevirerek). Mevcut modülün parçası; özellik gerekmez. | M |
| Derslik / oda çakışması | **Var** (DB), **kısmen** (UI) | `sessions_classroom_no_overlap` ve `sessions_teacher_no_overlap` sağlam. Ama üretimde çakışan ders sessizce atlanıp yalnızca sayısı dönüyor; hangi tarih, hangi oda gösterilmiyor. Oda donanımı (`classrooms.equipment`: piyano, davul seti) formda yok; enstrümana uygun oda önerisi yok. | Üretim RPC'sinin çakışan tarihleri liste olarak dönmesi; derslik formuna donanım alanı; sihirbazda enstrümanın gerektirdiği donanıma göre oda filtresi (**özellik** `academics.room_equipment`). | S–M |
| Öğrenci çakışması | **Yok** | Aynı öğrencinin aynı saatte iki dersi (ör. piyano + solfej, ya da kardeşlerin aynı veliyle gelmesi) hiç denetlenmiyor. Öğrenci `sessions` satırında değil, kayıtta olduğu için exclusion kısıtı yazılamaz. | Sihirbazda ve ders taşımada `check_student_conflicts(student_id, tstzrange)` RPC'si ile uyarı (engel değil). | S |
| Takvim görünümü | **Kısmen var** | Yalnızca haftalık liste; öğretmen/oda/öğrenci filtresi yok; ders kartında öğrenci adı değil grup adı var; öğretmen kendi programını ayrı göremiyor (RLS'de tüm dersleri görüyor). | `takvim`'e filtreler + "Oda × saat" ve "Öğretmen × saat" ızgara görünümü (müzik okulunun günlük ana ekranı). Öğretmen rolünde varsayılan filtre = kendisi. | M |
| Öğretmen müsaitliği | **Yok** | Öğretmenin hangi gün/saat okulda olduğu tutulmuyor; yarı zamanlı öğretmenler müzik okullarında çoğunlukta. | **Özellik** `hr.availability`: `staff_availability (staff_id, day_of_week, start_time, end_time)` + sihirbazda boş saat önerisi. | M |
| Kurum tatilleri / kapalı günler | **Kısmen var** | `holidays` tablosu ve üretimde atlama var; kuruma özel tatil ve dini bayram girecek ekran yok. | `ayarlar` altında "Tatil günleri" sekmesi. | S |
| Deneme dersi | **Kısmen var** | CRM'de `trial` aşaması var ama deneme dersi takvime konamıyor (ders grupsuz olamıyor, aday da öğrenci değil). | Adaydan `prospect` durumlu öğrenci (statü zaten var) + tek seferlik bireysel ders. `crm` **özelliği** `crm.trial_lesson`. | S |

### 4.2 İptal, telafi, erteleme ve yoklama

| İhtiyaç | Durum | Eksik | Önerilen çözüm | Büyüklük |
|---|---|---|---|---|
| Ders iptali | **Kısmen var** (yalnızca şema) | `status = 'cancelled'`, `cancelled_at`, `cancel_reason` var; iptal eden taraf (öğrenci/öğretmen/kurum) ve geç iptal bilgisi yok; ekranı yok. | `sessions`'a `cancelled_by_party ('student','teacher','institution')` + `is_late_cancel`; `dersIptal` action'ı. Geç iptal eşiği zamanla SQL'de hesaplanır (kural #6). **Özellik** `scheduling.cancellation` + **ayar** `late_cancel_hours` (vars. 24). | M |
| Telafi dersi | **Kısmen var** (yalnızca şema) | `is_makeup`, `makeup_of_session_id` var; telafi açma ekranı yok; "telafi hakkı bekleyen dersler" listesi yok; telafinin ne kadar süre içinde yapılabileceği kuralı yok. | **Özellik** `scheduling.makeup`: iptal edilen dersten "Telafi planla" → çakışma kontrollü yeni ders. Bekleyen telafiler listesi. **Ayar** `makeup_valid_days` (vars. 30), `makeup_on_student_cancel` (öğrenci iptalinde telafi hakkı doğar mı). | M |
| Erteleme | **Kısmen var** (yalnızca şema) | `postponed` durumu var, hiçbir yerde set edilmiyor; takvimde ayrı gösterilmiyor. | Ertelemeyi "iptal + otomatik telafi" olarak modellemek (tek eylem). Ayrı durum gerekmeyebilir; `postponed` yalnızca görsel etiket olarak kalır. | S (telafiyle birlikte) |
| Yoklama | **Var** | Tek kişilik grupta sorunsuz çalışır. Ancak bireysel derste "geldi/gelmedi" yetmez: "öğrenci haber vermeden gelmedi" (no-show) ile "öğretmen gelmedi" ayrımı hakediş ve paket hakkı için kritik. | Takvim kartından tek tık "Yapıldı / Gelmedi / Geç iptal" hızlı eylemi. `attendance.status`'a `no_show` eklemek yerine mevcut `absent` + oturumdaki iptal tarafı bilgisi yeterli. | S |
| Ders notu (öğretmenin işlediği konu, ödev) | **Kısmen var** (yalnızca şema) | `sessions.topic`/`notes` var; öğretmenin kendi dersinde güncelleme RLS'i bile var (`sessions_update_own_teacher`), ama ekranı yok. | Yoklama ekranına "Bu derste çalışılan / sonraki derse ödev" alanları. Mevcut modül. | S |
| Kayıt dondurma (tatil, sınav dönemi) | **Kısmen var** (yalnızca şema) | `enrollments.status = 'frozen'` var, ekranı yok; dondurma süresince derslerin iptali ve paket süresinin uzaması yok. | "Dondur (tarih aralığı)" eylemi → aralıktaki planlı dersleri kurum iptaliyle kapatır, pakette son kullanma tarihini öteler. | S–M |
| Öğrenci ayrılınca gelecekteki dersler ⚠G7 | **Yok** (hata) | `kayitKaldir` yalnızca kaydı kapatıyor; bireysel grupta dersler takvimde ve (planlananları say ayarı açıksa) hakedişte kalıyor. | Bireysel grupta kayıt kapanınca `left_at` sonrası planlı dersleri iptal eden RPC. Grup derslerinde mevcut davranış korunur. | S |

### 4.3 Ücretlendirme, tahsilat ve hakediş

| İhtiyaç | Durum | Eksik | Önerilen çözüm | Büyüklük |
|---|---|---|---|---|
| Aylık sabit ücret ("ayda 4 ders, X ₺") | **Var** | `fee_contracts` + taksit planıyla karşılanıyor (taksit = ay). Ders sayısıyla bağı yok ama bu modelde gerek de yok. | — (Sözleşme formunda bireysel kaydı seçebilmek yeterli; `class_group_id` zaten isteğe bağlı.) | — |
| Ders paketi (ör. 8 ders) ve kalan hak | **Yok** | Paket kavramı, hak defteri, son kullanma tarihi, hakkın hangi derste düştüğü yok. `courses.total_sessions` yalnızca bilgi alanı. | **Yeni modül (eklenti)** `lesson_packages` ("Ders Paketleri"), `depends_on {finance, scheduling}`: `package_templates` (ders sayısı, süre, fiyat, geçerlilik günü), `student_packages` (öğrenci, bireysel kayıt, sözleşme bağlantısı, başlangıç/bitiş), `package_ledger` (+hak satın alma, −yapılan ders, −geç iptal, +telafi iadesi). Düşüm yoklama kaydında ve iptalde DB tarafında (trigger/RPC). Paket alınınca sözleşme otomatik açılır (`create_fee_contract`). Öğrenci detayı + bireysel ders listesinde "Kalan: 3/8". Uyarı: 1 hak kaldığında. Sürücü kursu (direksiyon), spor (seans), dil (özel ders) de kullanır — satılabilir eklenti. | L |
| Ders başı ücret (yapıldıkça borçlandırma) | **Yok** | Ay sonunda "bu ay yapılan 5 ders × 600 ₺" sözleşmesi üretilemiyor. | `lesson_packages` modülünün **özelliği** `lesson_packages.pay_per_lesson`: dönem sonunda yapılan + ücretli iptal edilen dersleri sayıp sözleşme/taksit üreten `bill_lessons_for_period` RPC'si. | M |
| Süreye / enstrümana göre fiyat | **Kısmen var** | `courses.default_fee` program başına tek fiyat; 30/45/60 dakikalık ders için ayrı program açmak gerekiyor. | Paket şablonunda süre + fiyat; bireysel sihirbazda süre seçimi fiyatı önerir. Ayrı tablo gerekmez. | S (paket modülüyle) |
| Kardeş / çoklu enstrüman indirimi | **Kısmen var** | İndirim yalnızca elle tutar olarak giriliyor. | Şimdilik yeterli. İleride `finance` **ayarı** `sibling_discount_percent`. | S |
| Tahsilat | **Var** | Sözleşme → taksit → ödeme zinciri ve gecikme takibi çalışıyor. Gider (`expenses`) şeması var, ekranı yok (müzik okuluna özgü değil). | — | — |
| Öğretmen hakedişi (ders başı) | **Kısmen var** | `payroll_earnings` tamamlanan dersi sayıyor, ders başı/saatlik/aylık oran var. Ama: (1) personel başına tek oran (`payroll_rates_staff_unique`), süreye/enstrümana göre ayrım yok; (2) ders ancak yoklama ders bittikten sonra girilirse `completed` oluyor (`yoklama/actions.ts:97`); yoklaması girilmeyen ders hakedişe girmiyor; (3) "öğrenci gelmedi" ve "öğrenci geç iptal etti" derslerinde öğretmene ödenip ödenmeyeceği kuralı yok — bugün gelmeyen öğrencinin dersi ödeniyor, geç iptal ödenmiyor, ikisi de kurumun seçimi değil. | **Özellik** `payroll.rate_rules`: `payroll_rates`'e `subject_id`/`session_minutes` boyutu (benzersizlik kısıtı `(staff_id, subject_id, session_minutes, effective_from)` olur), en özel oran seçilir. **Ayarlar** `pay_on_no_show` (vars. açık), `pay_on_late_cancel` (vars. açık). `payroll_earnings` bu kurallarla yeniden yazılır; dönem detayında ders ders döküm. | M |

### 4.4 İletişim ve veli

| İhtiyaç | Durum | Eksik | Önerilen çözüm | Büyüklük |
|---|---|---|---|---|
| Veli bilgilendirmesi (ders hatırlatma, iptal/telafi bildirimi, kalan hak, ödeme hatırlatma) | **Yok** | `communication` modülü katalogda, menüde (`/duyurular`) ve izinlerde var; rota, şema, gönderim altyapısı yok. SMTP de yapılandırılmamış. | **Mevcut `communication` modülünü doldurmak:** `message_templates`, `message_log` (+ RLS), olay tetikleyicileri (ders iptal edildi, telafi planlandı, paket 1 hak kaldı, taksit gecikti), SMS sağlayıcısı (Netgsm / İleti Merkezi) + e-posta. Hatırlatmalar pg_cron'la. Özellikler: `communication.sms`, `communication.email`, `communication.auto_reminders`; ayar `reminder_hours_before`. Bilgilendirme mesajı İYS kapsamı dışında ama ticari ileti değil olduğundan emin olunmalı. | L |
| Veli/öğrenci portalı (programı, kalan hakkı, ödemeyi görme) | **Yok** | `portal` modülü ve RLS politikaları (`*_select_portal`) hazır; arayüz yok. | Ayrı iş; müzik okulu için öncelik bildirimden sonra. | L |

### 4.5 Müziğe özgü ihtiyaçlar

| İhtiyaç | Durum | Eksik | Önerilen çözüm | Büyüklük |
|---|---|---|---|---|
| Enstrüman bilgisi | **Kısmen var** | Enstrüman = branş (`subjects`; müzik kursu terminolojisinde "Enstrüman"). Öğrencinin kendi enstrümanı var mı, el/boy ölçüsü gibi bilgiler için `custom_field_definitions` + `students.custom_fields` şeması var ama özel alan ekranı yok. | Genel **özel alan** ekranı (`ayarlar` → "Ek alanlar") + öğrenci formunda render. Tüm sektörlere yarar. | M |
| Seviye / kur takibi | **Kısmen var** | `courses.level` program seviyesi (serbest metin); `students.grade_level` okul sınıfı. Öğrencinin enstrüman bazında seviye geçmişi (ör. Gitar: Başlangıç → Orta, tarih + değerlendiren öğretmen) yok. | **Yeni modül (eklenti)** `music_progress` ("Müzik Gelişim Takibi"), `depends_on {academics}`: `level_scales` (kurumun seviye tanımları; ABRSM Grade 1–8, Trinity, kurum içi kur) + `student_levels` (öğrenci, enstrüman, seviye, tarih, öğretmen). Öğrenci detayında zaman çizelgesi. | M |
| Repertuvar | **Yok** | Eser kataloğu, öğrencinin çalıştığı/bitirdiği eserler yok. | Aynı modülün **özelliği** `music_progress.repertoire`: `repertoire_pieces` (eser, besteci, enstrüman, seviye) + `student_repertoire` (durum: başladı / çalışıyor / tamamlandı / sahnede çalındı; başlama-bitiş). Ders notundan esere bağlantı. | M |
| Müzik sınavları (kur geçiş, ABRSM/Trinity, konservatuvar hazırlık) | **Kısmen var** | `exams` modülü doğru/yanlış/net ve `exam_type in ('tyt','ayt','lgs',...)` ile kurulu; müzik sınavında puan / derece (Distinction, Merit, Pass) / bölüm bölüm değerlendirme (gam, eser, deşifre, kulak) gerekiyor. | `music_progress` **özelliği** `music_progress.exams`: sınav kaydı + bölüm puanları + sonuç derecesi; geçerse `student_levels`'a otomatik yeni seviye. Mevcut `performance` modülünü genişletmek yerine ayrı tutmak, dershane mantığını kirletmez. | M |
| Konser / resital | **Yok** | Etkinlik, katılımcı, çalınacak eser, sıra, prova takvimi, oda rezervasyonu yok. | **Yeni modül (eklenti)** `events` ("Etkinlik ve Konserler"): `events` (tarih, mekân, tür), `event_performers` (öğrenci, eser — repertuvara bağlanır, sıra), provalar `sessions`'a grup türü `event` ile girer (oda çakışması bedava gelir). Veli bildirimi iletişim modülünden. Dans, tiyatro, spor (turnuva) da kullanır. | M–L |
| Enstrüman envanteri / kiralama | **Yok** | Okulun enstrümanlarının öğrenciye kiralanması, depozito, iade. | `library` modülünün kalıbıyla **yeni modül (eklenti)** `instrument_rental`: envanter + kiralama + iade; kira bedeli sözleşmeye bağlanır. Öncelik düşük. | M |
| Ödev / çalışma takibi | **Kısmen var** ⚠G10 | Ödev gruba veriliyor; bireysel ders tek kişilik grup olduğundan çalışır. Günlük çalışma süresi (pratik günlüğü) yok. | Şimdilik yeterli; pratik günlüğü portal gelince. | — |

### 4.6 Sektör şablonu ve raporlar

| İhtiyaç | Durum | Eksik | Önerilen çözüm | Büyüklük |
|---|---|---|---|---|
| Müzik okulu kurulum şablonu | **Kısmen var** | `tenant_types.music_school` var (`core_catalog.sql:115`): varsayılan modüller `core, students, academics, scheduling, finance`; terminolojide `class_group = "Grup"`. Bireysel ders ağırlıklı kurum için `hr` + `payroll` + paket modülü varsayılan değil; grup kontenjanı, grup dönem tarihleri gibi özellikler gereksiz açık geliyor. | Şablonu güncellemek (yeni migration, kural: mevcut satırı `update`): varsayılan modüllere `hr`, `payroll`; terminolojide `classroom = "Stüdyo/Oda"`. `tenant_types`'a `default_features jsonb` ve `default_settings jsonb` kolonları ekleyip onboarding'de `tenant_modules.features/settings`'e yazmak (`academics.private_lessons` açık, `academics.capacity` kapalı vb.). Ayrıca "Bireysel ders ağırlıklı / grup ağırlıklı" seçimi sihirbazda tek soru. | S–M |
| Raporlar | **Kısmen var** ⚠G9 | Doluluk grup kontenjanına göre; müzik okulunun baktığı öğretmen doluluğu (haftalık saat), oda doluluğu, iptal/telafi oranı, öğrenci kaybı (paketi yenilemeyen), öğretmen başına gelir yok. | `get_reports_summary`'e bireysel ders bölümü ya da ayrı `get_private_lesson_report` RPC'si. | M |

## 5. Önerilen öncelik sırası

Sıra, "bir müzik okuluna ilk gün verilebilir mi?" sorusuna göre. Her adım
bir öncekinin üstüne kurulur.

**Faz 1 — Bireysel ders çalışır hale gelsin (MVP, ≈ 2 hafta)**
1. `academics.private_lessons`: grup türü + bireysel ders sihirbazı + RPC + öğrenci detayında dersler kartı. (M)
2. G7/G8 hataları: kayıt kapanınca / kural kaldırılınca / saat değişince gelecek planlı derslerin iptali. (S) — grup dersleri için de bugünkü hatayı kapatır.
3. Tekil ders işlemleri: taşı, öğretmen/oda değiştir, tek seferlik ders ekle. (M)
4. İptal + telafi + erteleme (`scheduling.cancellation`, `scheduling.makeup` ve ayarları). (M)
5. Takvim filtreleri + oda×saat / öğretmen×saat görünümü + öğrenci çakışma uyarısı + hızlı yoklama. (M)
6. İleri doğru otomatik ders üretimi (`rolling_weeks` + pg_cron). (M)
7. `music_school` şablonu: varsayılan modül/özellik/ayar/terminoloji. (S–M)

**Faz 2 — Para doğru hesaplansın (≈ 2 hafta)**
8. `lesson_packages` modülü: paket, hak defteri, kalan hak, son kullanma. (L)
9. Hakediş kuralları (`payroll.rate_rules`, `pay_on_no_show`, `pay_on_late_cancel`). (M)
10. Ders başı faturalama (`lesson_packages.pay_per_lesson`). (M) — aylık sabit ücretle çalışan okul için ertelenebilir.

**Faz 3 — Veli bilgilendirmesi (≈ 1–2 hafta)**
11. `communication` modülü: SMS/e-posta, şablonlar, ders hatırlatma, iptal/telafi bildirimi, "1 hak kaldı", gecikmiş taksit. (L)
12. Ders notu ekranı + tatil günleri ekranı + deneme dersi akışı. (S'ler)

**Faz 4 — Müziğe özgü değer (≈ 2–3 hafta)**
13. `music_progress`: seviye takibi → repertuvar → müzik sınavları. (M+M+M)
14. `events`: konser/resital. (M–L)
15. Özel alan ekranı (tüm sektörler). (M)
16. Müzik okulu raporları. (M)
17. `instrument_rental`, öğretmen müsaitliği, veli portalı. (M, M, L)

## 6. Karar bekleyen sorular

1. **Model:** "Tek kişilik grup + tür" (öneri A) onaylanıyor mu, yoksa dersi gruptan ayırmak (B) mı isteniyor?
2. **Ücret modeli önceliği:** Hedeflenen okullarda en yaygın olan hangisi — aylık sabit, paket, ders başı? Paket modülünün Faz 2'de mi yoksa Faz 1'de mi olacağını bu belirler.
3. **İptal politikası varsayılanları:** Geç iptal eşiği 24 saat mi; geç iptalde hak düşsün ve öğretmene ödensin mi; öğrenci iptalinde telafi hakkı doğsun mu? (Hepsi ayar olacak; yalnızca varsayılan değer seçilecek.)
4. ~~**SMS sağlayıcısı:** Netgsm, İleti Merkezi ya da başka?~~ **Karar (2026-12-09):** SMS kullanılmayacak; kanal
   tamamen kaldırıldı (`20261209170000_remove_sms_channel.sql`). Bildirimler WhatsApp (elle) ve e-postayla.
5. **Fiyatlandırma:** `lesson_packages`, `music_progress`, `events` eklenti olarak mı satılacak, yoksa müzik okulu planına dahil mi?

---

## 7. Uygulama durumu (2026-11-05)

Karar: **Seçenek A** (tek kişilik grup + `class_groups.group_type`). Bölüm 4'teki maddelerin tamamı kodlandı;
migration'lar henüz canlı veritabanına **uygulanmadı**.

| Katman | Dosyalar |
|---|---|
| Bireysel ders, iptal/telafi/erteleme, dondurma, müsaitlik, deneme dersi, ileri üretim, sektör şablonu | `supabase/migrations/20261105090000_private_lessons.sql` |
| Ders paketleri, hak defteri, ders başı faturalama | `20261105091000_lesson_packages.sql` |
| Hak ediş kuralları (branş/süre, gelmedi/geç iptal) | `20261105092000_payroll_rules.sql` |
| İletişim: şablon, duyuru, mesaj kuyruğu, otomatik bildirim | `20261105093000_communication.sql` |
| Gelişim (seviye, repertuvar, müzik sınavı), etkinlik, enstrüman kiralama | `20261105094000_music_modules.sql` |
| Ders raporu | `20261105095000_private_lesson_reports.sql` |
| **Çift yabancı anahtar düzeltmesi** (canlıdaki PGRST201 hatası) | `20261105099000_tenant_fk_consolidation.sql` |

Ekranlar: `/bireysel`, `/bireysel/[grupId]`, `/takvim` (filtre + günlük oda/öğretmen ızgarası), `/takvim/[dersId]`,
`/takvim/telafi`, `/takvim/tatiller`, `/takvim/rapor`, `/paketler`, `/paketler/ders-basi`, `/duyurular`, `/mesajlar`,
`/mesajlar/sablonlar`, `/gelisim`, `/gelisim/repertuvar`, `/gelisim/sinavlar(/[id])`, `/etkinlikler(/[id])`,
`/enstrumanlar`, `/hakedis/[personelId]`, `/ayarlar/ek-alanlar`; derslik donanımı, öğretmen müsaitliği, adayda deneme
dersi, öğrenci detayında yeni kartlar, grup ekranında ek ders.

Doğrulama: migration'lar PGlite (WASM Postgres) üzerinde senaryo testleriyle çalıştırıldı (RLS altında
`authenticated` rolüyle); `tsc`, `eslint`, `next build` temiz. Tarayıcıda uçtan uca test yapılmadı.

Kapsam dışı kalan: veli/öğrenci portalı arayüzü (RLS politikaları hazır), gerçek e-posta sağlayıcı hesabı
(Resend ortam değişkenleri tanımlanınca çalışır; SMS 2026-12-09'da kaldırıldı), gider ekranı.

Canlıya alma adımları:
1. Migration'ları sırayla uygula (Supabase SQL Editor ya da `supabase db push`). `20261105099000` mevcut
   PGRST201 hatasını da giderir.
2. Supabase'de `pg_cron` eklentisi açık değilse aç; migration'lar iki görevi zamanlar
   (`dersyap-extend-rolling-sessions`, `dersyap-enqueue-messages`). Kontrol: `select * from cron.job;`
3. Sunucu ortam değişkenleri: `CRON_SECRET` (≥16 karakter); isteğe bağlı `RESEND_API_KEY`, `MAIL_FROM`
   (e-posta için; kuyruk `SUPABASE_SERVICE_ROLE_KEY` ister).
4. Sunucu cron'u (5 dk): `curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" https://<alan>/api/zamanlanmis/mesajlar`
