-- =============================================================================
-- DersYap — Platform kataloğu: modüller, izinler, kurum tipleri, hazır roller
-- =============================================================================
-- Bu dosya veri (seed) yükler, yapı kurmaz. Yeni bir modül veya sektör desteği
-- eklemek, buraya satır eklemekle başlar.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Modüller
-- -----------------------------------------------------------------------------
insert into public.modules (code, name, description, category, is_core, depends_on, icon, base_route, sort_order) values
  ('core',          'Kurum Yönetimi',        'Kurum ayarları, şubeler, kullanıcılar, roller ve yetkiler.', 'system',    true,  '{}',                        'building-2',   '/ayarlar',      10),
  ('students',      'Öğrenci Yönetimi',      'Öğrenci kayıtları, veli bilgileri, belgeler ve iletişim.',    'core',      true,  '{}',                        'users',        '/ogrenciler',   20),
  ('academics',     'Eğitim Yapısı',         'Branşlar, kurs programları, sınıf/gruplar ve derslikler.',    'core',      true,  '{"students"}',              'library',      '/egitim',       30),
  ('scheduling',    'Takvim ve Yoklama',     'Ders programı, tekrarlayan dersler, yoklama ve telafi.',      'operations', false, '{"academics"}',            'calendar-days','/takvim',       40),
  ('finance',       'Tahsilat ve Finans',    'Ücret paketleri, taksitler, tahsilat, gider ve alacak takibi.','operations', false, '{"students"}',            'wallet',       '/finans',       50),
  ('performance',   'Ölçme ve Değerlendirme','Deneme sınavları, sonuç analizi, ödev ve konu takibi.',       'academic',  false, '{"academics"}',             'trending-up',  '/performans',   60),
  ('portal',        'Veli ve Öğrenci Portalı','Velilere devam, ödeme ve başarı görünürlüğü.',               'engagement', false, '{"students"}',             'monitor-smartphone','/portal',  70),
  ('communication', 'İletişim',              'Duyuru, mesajlaşma, SMS ve e-posta bildirimleri.',            'engagement', false, '{"students"}',             'megaphone',    '/iletisim',     80),
  ('reports',       'Raporlar',              'Yönetim panosu, gelir ve doluluk raporları, dışa aktarım.',   'insight',   false, '{}',                        'bar-chart-3',  '/raporlar',     90),
  ('hr',            'Personel',              'Öğretmen ve personel kayıtları, puantaj, hakediş.',           'operations', false, '{}',                       'briefcase',    '/personel',    100);

-- -----------------------------------------------------------------------------
-- İzinler
-- -----------------------------------------------------------------------------
insert into public.permissions (code, module_code, name, description, sort_order) values
  -- Kurum yönetimi
  ('core.tenant.read',        'core', 'Kurum bilgilerini görüntüle',    null, 10),
  ('core.tenant.update',      'core', 'Kurum bilgilerini düzenle',      'Ünvan, iletişim, fatura bilgileri ve genel ayarlar.', 20),
  ('core.branch.manage',      'core', 'Şubeleri yönet',                 null, 30),
  ('core.member.manage',      'core', 'Kullanıcıları ve davetleri yönet', 'Personel ekleme, rol atama, erişim kaldırma.', 40),
  ('core.role.manage',        'core', 'Rolleri ve yetkileri yönet',     null, 50),
  ('core.module.manage',      'core', 'Modülleri aç/kapat',             null, 60),
  ('core.audit.read',         'core', 'Denetim kayıtlarını görüntüle',  null, 70),

  -- Öğrenci yönetimi
  ('students.student.read',   'students', 'Öğrencileri görüntüle',      null, 10),
  ('students.student.create', 'students', 'Öğrenci kaydı oluştur',      null, 20),
  ('students.student.update', 'students', 'Öğrenci kaydını düzenle',    null, 30),
  ('students.student.delete', 'students', 'Öğrenci kaydını sil',        'Kayıt arşivlenir, kalıcı silme ayrı bir işlemdir.', 40),
  ('students.guardian.read',  'students', 'Veli bilgilerini görüntüle', null, 50),
  ('students.guardian.manage','students', 'Veli bilgilerini yönet',     null, 60),
  ('students.document.manage','students', 'Öğrenci belgelerini yönet',  'Sözleşme, kimlik fotokopisi, sağlık raporu gibi ekler.', 70),

  -- Eğitim yapısı
  ('academics.subject.manage',     'academics', 'Branşları yönet',        null, 10),
  ('academics.course.manage',      'academics', 'Kurs programlarını yönet', null, 20),
  ('academics.class_group.manage', 'academics', 'Sınıf/grupları yönet',   null, 30),
  ('academics.classroom.manage',   'academics', 'Derslikleri yönet',      null, 40),
  ('academics.enrollment.manage',  'academics', 'Öğrenci kayıtlarını yönet', 'Öğrenciyi sınıfa/gruba yerleştirme ve çıkarma.', 50),

  -- Takvim ve yoklama
  ('scheduling.session.read',      'scheduling', 'Ders programını görüntüle', null, 10),
  ('scheduling.session.manage',    'scheduling', 'Ders programını düzenle',   'Ders ekleme, erteleme, iptal ve telafi.', 20),
  ('scheduling.attendance.read',   'scheduling', 'Yoklamaları görüntüle',     null, 30),
  ('scheduling.attendance.record', 'scheduling', 'Yoklama al',                null, 40),

  -- Finans
  ('finance.contract.read',   'finance', 'Ücret sözleşmelerini görüntüle', null, 10),
  ('finance.contract.manage', 'finance', 'Ücret sözleşmesi oluştur/düzenle', 'Tutar, indirim ve taksit planı belirleme.', 20),
  ('finance.payment.read',    'finance', 'Tahsilatları görüntüle',        null, 30),
  ('finance.payment.create',  'finance', 'Tahsilat kaydet',               null, 40),
  ('finance.payment.delete',  'finance', 'Tahsilat kaydını iptal et',     'Hassas işlem; denetim kaydına yazılır.', 50),
  ('finance.expense.manage',  'finance', 'Giderleri yönet',               null, 60),
  ('finance.report.read',     'finance', 'Mali raporları görüntüle',      'Gelir tablosu, alacak yaşlandırma, tahsilat performansı.', 70),

  -- Performans
  ('performance.exam.manage',      'performance', 'Sınavları yönet',        null, 10),
  ('performance.result.read',      'performance', 'Sınav sonuçlarını görüntüle', null, 20),
  ('performance.result.manage',    'performance', 'Sınav sonuçlarını gir/düzenle', null, 30),
  ('performance.assignment.manage','performance', 'Ödevleri yönet',         null, 40),
  ('performance.study.read',       'performance', 'Çalışma takibini görüntüle', null, 50),

  -- Portal
  ('portal.access.manage', 'portal', 'Portal erişimlerini yönet', 'Veli ve öğrenci hesaplarını açma/kapatma.', 10),

  -- İletişim
  ('communication.announcement.manage', 'communication', 'Duyuruları yönet', null, 10),
  ('communication.message.send',        'communication', 'Mesaj/SMS gönder', 'Ücretli kanallar dahil.', 20),

  -- Raporlar
  ('reports.dashboard.read', 'reports', 'Yönetim panosunu görüntüle', null, 10),
  ('reports.export.create',  'reports', 'Rapor dışa aktar',           'Excel/PDF indirme.', 20),

  -- Personel
  ('hr.staff.manage',      'hr', 'Personel kayıtlarını yönet', null, 10),
  ('hr.attendance.manage', 'hr', 'Personel puantajını yönet',  null, 20),
  ('hr.payroll.read',      'hr', 'Hakediş ve ödemeleri görüntüle', null, 30);

-- -----------------------------------------------------------------------------
-- Kurum tipleri
-- -----------------------------------------------------------------------------
-- terminology: arayüzdeki sözcükler kuruma göre değişir. Bir dershanede "sınıf"
-- denen şeye müzik atölyesinde "grup", spor okulunda "takım" denir. Aynı tabloyu
-- farklı isimle göstermek, ürünün o sektöre ait hissettirmesini sağlar.
insert into public.tenant_types (code, name, description, default_modules, terminology, icon, sort_order) values
  ('tutoring_center', 'Dershane / Etüt Merkezi',
   'Sınav hazırlık, etüt ve takviye kursları.',
   '{"core","students","academics","scheduling","finance","performance","reports"}',
   '{"class_group":"Sınıf","session":"Ders","course":"Kurs Programı","classroom":"Derslik","subject":"Ders/Branş"}',
   'graduation-cap', 10),

  ('private_tutor', 'Özel Ders Öğretmeni',
   'Bireysel veya küçük gruplarla özel ders veren eğitmenler.',
   '{"core","students","academics","scheduling","finance"}',
   '{"class_group":"Ders Grubu","session":"Ders","course":"Ders Programı","classroom":"Mekân","subject":"Branş"}',
   'user-round', 20),

  ('language_school', 'Dil Kursu',
   'Yabancı dil eğitimi veren kurumlar.',
   '{"core","students","academics","scheduling","finance","performance","communication"}',
   '{"class_group":"Sınıf","session":"Ders","course":"Seviye Programı","classroom":"Derslik","subject":"Dil"}',
   'languages', 30),

  ('music_school', 'Müzik Kursu',
   'Enstrüman ve ses eğitimi veren atölyeler.',
   '{"core","students","academics","scheduling","finance"}',
   '{"class_group":"Grup","session":"Ders","course":"Enstrüman Programı","classroom":"Stüdyo","subject":"Enstrüman"}',
   'music', 40),

  ('art_school', 'Sanat Atölyesi',
   'Resim, seramik, tasarım ve benzeri atölye eğitimleri.',
   '{"core","students","academics","scheduling","finance"}',
   '{"class_group":"Atölye Grubu","session":"Seans","course":"Atölye Programı","classroom":"Atölye","subject":"Dal"}',
   'palette', 50),

  ('sports_club', 'Spor Okulu',
   'Branş bazlı spor eğitimi ve kulüp faaliyetleri.',
   '{"core","students","academics","scheduling","finance","communication"}',
   '{"class_group":"Takım","session":"Antrenman","course":"Branş Programı","classroom":"Salon/Saha","subject":"Branş"}',
   'volleyball', 60),

  ('driving_school', 'Sürücü Kursu',
   'Ehliyet sınıfları, direksiyon ve teorik ders takibi.',
   '{"core","students","academics","scheduling","finance"}',
   '{"class_group":"Grup","session":"Ders","course":"Ehliyet Sınıfı","classroom":"Derslik","subject":"Ders Türü"}',
   'car-front', 70),

  ('vocational_course', 'Meslek Edindirme Kursu',
   'Sertifikalı meslek ve beceri kursları.',
   '{"core","students","academics","scheduling","finance","reports"}',
   '{"class_group":"Sınıf","session":"Ders","course":"Kurs Programı","classroom":"Atölye/Derslik","subject":"Alan"}',
   'wrench', 80),

  ('exam_prep', 'Sınav Hazırlık Merkezi',
   'KPSS, ALES, YDS ve benzeri sınavlara hazırlık.',
   '{"core","students","academics","scheduling","finance","performance","reports"}',
   '{"class_group":"Sınıf","session":"Ders","course":"Hazırlık Programı","classroom":"Derslik","subject":"Ders"}',
   'file-check', 90),

  ('other', 'Diğer',
   'Yukarıdakilere uymayan eğitim kurumları.',
   '{"core","students","academics","scheduling","finance"}',
   '{"class_group":"Grup","session":"Ders","course":"Program","classroom":"Derslik","subject":"Konu"}',
   'shapes', 999);

-- -----------------------------------------------------------------------------
-- Sistem rolü şablonları (tenant_id null)
-- -----------------------------------------------------------------------------
-- Yeni kurum açıldığında bu roller kiracıya kopyalanır. Kiracı bunları
-- düzenleyebilir; şablonun kendisi değişmez.
insert into public.roles (id, tenant_id, code, name, description, is_system, grants_all, sort_order) values
  (public.uuid_generate_v7(), null, 'owner',      'Kurum Sahibi',   'Tüm yetkilere sahiptir; kurum hesabının sorumlusu.', true, true,  10),
  (public.uuid_generate_v7(), null, 'admin',      'Yönetici',       'Kurum işleyişinin tamamını yönetir; abonelik ve rol ayarları hariç.', true, false, 20),
  (public.uuid_generate_v7(), null, 'manager',    'Şube Müdürü',    'Bağlı olduğu şubenin operasyonunu yönetir.', true, false, 30),
  (public.uuid_generate_v7(), null, 'accountant', 'Muhasebe',       'Tahsilat, gider ve mali raporlardan sorumludur.', true, false, 40),
  (public.uuid_generate_v7(), null, 'teacher',    'Öğretmen',       'Kendi derslerini, yoklamalarını ve öğrenci değerlendirmelerini yönetir.', true, false, 50),
  (public.uuid_generate_v7(), null, 'assistant',  'Danışma/Sekreter','Kayıt, iletişim ve takvim işlerini yürütür; mali verilere sınırlı erişir.', true, false, 60);

-- -----------------------------------------------------------------------------
-- Şablon rollerin izinleri
-- -----------------------------------------------------------------------------
-- owner rolüne izin yazılmıyor: grants_all bayrağı zaten her şeyi kapsıyor.
-- Böylece yeni bir modül eklendiğinde tüm kurum sahiplerinin rolünü güncellemek
-- gerekmiyor.

-- Yönetici: rol ve modül yönetimi dışında her şey.
insert into public.role_permissions (role_id, permission_code)
select r.id, p.code
from public.roles r
cross join public.permissions p
where r.tenant_id is null and r.code = 'admin'
  and p.code not in ('core.role.manage', 'core.module.manage');

-- Şube müdürü: operasyon tamamı, mali raporlar dahil; kurum ayarları hariç.
insert into public.role_permissions (role_id, permission_code)
select r.id, p.code
from public.roles r
cross join public.permissions p
where r.tenant_id is null and r.code = 'manager'
  and (
    p.module_code in ('students', 'academics', 'scheduling', 'performance', 'communication', 'reports')
    or p.code in ('core.tenant.read', 'finance.contract.read', 'finance.payment.read',
                  'finance.payment.create', 'finance.report.read', 'portal.access.manage')
  );

-- Muhasebe: finans tamamı + öğrenci ve sözleşme görünürlüğü.
insert into public.role_permissions (role_id, permission_code)
select r.id, p.code
from public.roles r
cross join public.permissions p
where r.tenant_id is null and r.code = 'accountant'
  and (
    p.module_code = 'finance'
    or p.code in ('core.tenant.read', 'students.student.read', 'students.guardian.read',
                  'reports.dashboard.read', 'reports.export.create', 'hr.payroll.read')
  );

-- Öğretmen: kendi dersleri ve öğrencileri. Mali veriye erişimi yok.
-- Not: "kendi dersi" sınırı izinle değil, RLS politikasıyla uygulanır; buradaki
-- izinler yalnızca hangi ekranların açılabileceğini belirler.
insert into public.role_permissions (role_id, permission_code)
select r.id, p.code
from public.roles r
cross join public.permissions p
where r.tenant_id is null and r.code = 'teacher'
  and p.code in (
    'students.student.read', 'students.guardian.read',
    'academics.class_group.manage', 'academics.enrollment.manage',
    'scheduling.session.read', 'scheduling.attendance.read', 'scheduling.attendance.record',
    'performance.exam.manage', 'performance.result.read', 'performance.result.manage',
    'performance.assignment.manage', 'performance.study.read',
    'communication.announcement.manage'
  );

-- Danışma: kayıt ve iletişim; tahsilat kaydedebilir ama silemez, rapor göremez.
insert into public.role_permissions (role_id, permission_code)
select r.id, p.code
from public.roles r
cross join public.permissions p
where r.tenant_id is null and r.code = 'assistant'
  and p.code in (
    'core.tenant.read',
    'students.student.read', 'students.student.create', 'students.student.update',
    'students.guardian.read', 'students.guardian.manage', 'students.document.manage',
    'academics.class_group.manage', 'academics.enrollment.manage', 'academics.classroom.manage',
    'scheduling.session.read', 'scheduling.session.manage',
    'scheduling.attendance.read', 'scheduling.attendance.record',
    'finance.contract.read', 'finance.payment.read', 'finance.payment.create',
    'communication.announcement.manage', 'communication.message.send',
    'portal.access.manage'
  );
