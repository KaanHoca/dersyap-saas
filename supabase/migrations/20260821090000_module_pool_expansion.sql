-- =============================================================================
-- Modül havuzu genişletme — Faz A: katalog (7 yeni modül)
-- =============================================================================
-- Piyasa araştırması (TR dershane + uluslararası tuition yazılımları) ışığında
-- en yaygın eksik modüller havuza ekleniyor. Bu dosya YALNIZCA katalog/veri:
-- modules satırları, izinler, rol atamaları, plan kapsamı, eklenti fiyatları ve
-- demo kiracıda etkinleştirme. Tablolar + RLS + ekranlar sonraki fazlarda.
--
--   crm         Aday ve Ön Kayıt (satış hunisi / lead)
--   homework    Ödev Takibi
--   mock_exams  Deneme Sınavı Analizi (net, sıralama)
--   transport   Servis ve Ulaşım
--   library     Kütüphane
--   guidance    Rehberlik
--   payroll     Öğretmen Hak Ediş
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Modüller
-- -----------------------------------------------------------------------------
insert into public.modules (code, name, description, category, is_core, depends_on, icon, base_route, sort_order) values
  ('crm',        'Aday ve Ön Kayıt',       'Aday öğrenci takibi, görüşme kayıtları, ön kayıt ve öğrenciye dönüştürme.', 'growth',     false, '{}',            'user-plus',      '/aday',       110),
  ('homework',   'Ödev Takibi',            'Ödev oluşturma, gruplara atama, teslim ve değerlendirme takibi.',          'academic',   false, '{"academics"}', 'clipboard-list', '/odevler',    120),
  ('mock_exams', 'Deneme Sınavı Analizi',  'Deneme sınavları, ders bazlı net, sıralama ve gelişim analizi.',           'academic',   false, '{"academics"}', 'target',         '/denemeler',  130),
  ('transport',  'Servis ve Ulaşım',       'Araç, güzergah ve öğrenci-servis atamalarının yönetimi.',                  'operations', false, '{"students"}',  'bus',            '/servisler',  140),
  ('library',    'Kütüphane',              'Kitap envanteri, ödünç verme ve iade takibi.',                             'operations', false, '{"students"}',  'book-open',      '/kutuphane',  150),
  ('guidance',   'Rehberlik',              'Öğrenci ve veli görüşme kayıtları, rehberlik notları ve anketler.',        'engagement', false, '{"students"}',  'heart-handshake','/rehberlik',  160),
  ('payroll',    'Öğretmen Hak Ediş',      'Ders başı/saatlik ücret tanımı ve dönemsel hak ediş hesabı.',              'operations', false, '{"hr"}',        'banknote',       '/hakedis',    170)
on conflict (code) do nothing;

-- Eklenti fiyatları (aylık ₺). Hepsi ayrı satılabilen eklenti.
update public.modules set is_addon = true, monthly_price = 149 where code = 'crm';
update public.modules set is_addon = true, monthly_price = 99  where code = 'homework';
update public.modules set is_addon = true, monthly_price = 149 where code = 'mock_exams';
update public.modules set is_addon = true, monthly_price = 129 where code = 'transport';
update public.modules set is_addon = true, monthly_price = 79  where code = 'library';
update public.modules set is_addon = true, monthly_price = 99  where code = 'guidance';
update public.modules set is_addon = true, monthly_price = 99  where code = 'payroll';

-- -----------------------------------------------------------------------------
-- İzinler
-- -----------------------------------------------------------------------------
insert into public.permissions (code, module_code, name, description, sort_order) values
  -- Aday / CRM
  ('crm.lead.read',            'crm', 'Adayları görüntüle',            null, 10),
  ('crm.lead.manage',          'crm', 'Aday kaydı oluştur/düzenle',    'Aday ekleme, görüşme notu, durum güncelleme.', 20),
  ('crm.lead.convert',         'crm', 'Adayı öğrenciye dönüştür',      'Kazanılan adayı öğrenci kaydına çevirir.', 30),
  -- Ödev
  ('homework.assignment.read',   'homework', 'Ödevleri görüntüle',     null, 10),
  ('homework.assignment.manage', 'homework', 'Ödev oluştur/düzenle',   null, 20),
  -- Deneme sınavı
  ('mock_exams.exam.manage',   'mock_exams', 'Deneme sınavı oluştur/düzenle', null, 10),
  ('mock_exams.result.read',   'mock_exams', 'Deneme sonuçlarını görüntüle',  null, 20),
  ('mock_exams.result.manage', 'mock_exams', 'Deneme sonucu gir/düzenle',     null, 30),
  -- Servis
  ('transport.route.read',     'transport', 'Servisleri görüntüle',    null, 10),
  ('transport.route.manage',   'transport', 'Servis ve güzergah yönet', 'Araç, güzergah ve öğrenci atamaları.', 20),
  -- Kütüphane
  ('library.book.read',        'library', 'Kitapları görüntüle',       null, 10),
  ('library.book.manage',      'library', 'Kitap envanterini yönet',   null, 20),
  ('library.loan.manage',      'library', 'Ödünç ver/iade al',         null, 30),
  -- Rehberlik
  ('guidance.session.read',    'guidance', 'Rehberlik kayıtlarını görüntüle', null, 10),
  ('guidance.session.manage',  'guidance', 'Rehberlik görüşmesi kaydet/düzenle', null, 20),
  -- Hak ediş
  ('payroll.rate.manage',      'payroll', 'Ücret oranlarını yönet',    'Öğretmen ders başı/saatlik ücret tanımı.', 10),
  ('payroll.earning.read',     'payroll', 'Hak edişleri görüntüle',    null, 20)
on conflict (code) do nothing;

-- -----------------------------------------------------------------------------
-- Rol atamaları
-- -----------------------------------------------------------------------------
-- Şablon roller (tenant_id null) VE mevcut kiracı rolleri kod üzerinden ele
-- alınır; böylece hem gelecekteki hem de mevcut kurumlar yeni izinleri alır.
-- owner rolüne yazılmaz: grants_all zaten kapsar.

-- Yönetici: tüm yeni izinler.
insert into public.role_permissions (role_id, permission_code)
select r.id, p.code
from public.roles r
cross join public.permissions p
where r.code = 'admin'
  and p.module_code in ('crm','homework','mock_exams','transport','library','guidance','payroll')
on conflict do nothing;

-- Şube müdürü: hak ediş oran yönetimi hariç hepsi.
insert into public.role_permissions (role_id, permission_code)
select r.id, p.code
from public.roles r
cross join public.permissions p
where r.code = 'manager'
  and (
    p.module_code in ('crm','homework','mock_exams','transport','library','guidance')
    or p.code = 'payroll.earning.read'
  )
on conflict do nothing;

-- Muhasebe: hak ediş (oran + görüntüleme).
insert into public.role_permissions (role_id, permission_code)
select r.id, p.code
from public.roles r
cross join public.permissions p
where r.code = 'accountant'
  and p.code in ('payroll.rate.manage','payroll.earning.read')
on conflict do nothing;

-- Öğretmen: ödev, deneme sonucu, rehberlik.
insert into public.role_permissions (role_id, permission_code)
select r.id, p.code
from public.roles r
cross join public.permissions p
where r.code = 'teacher'
  and p.code in (
    'homework.assignment.read','homework.assignment.manage',
    'mock_exams.result.read','mock_exams.result.manage',
    'guidance.session.read','guidance.session.manage'
  )
on conflict do nothing;

-- Danışma/Sekreter: aday, kütüphane ödünç, servis görüntüleme.
insert into public.role_permissions (role_id, permission_code)
select r.id, p.code
from public.roles r
cross join public.permissions p
where r.code = 'assistant'
  and p.code in (
    'crm.lead.read','crm.lead.manage','crm.lead.convert',
    'library.book.read','library.loan.manage',
    'transport.route.read'
  )
on conflict do nothing;

-- -----------------------------------------------------------------------------
-- Plan kapsamı: Kurumsal plan tüm modülleri içerir.
-- -----------------------------------------------------------------------------
insert into public.plan_modules (plan_code, module_code)
select 'kurumsal', code
from public.modules
where code in ('crm','homework','mock_exams','transport','library','guidance','payroll')
on conflict do nothing;

-- -----------------------------------------------------------------------------
-- Demo kiracıda etkinleştir (deneme kapsamında zaten hak ediliyor; nav ekranlar
-- eklendikçe görünür).
-- -----------------------------------------------------------------------------
insert into public.tenant_modules (tenant_id, module_code, is_enabled)
select t.id, v.code, true
from public.tenants t
cross join (values ('crm'),('homework'),('mock_exams'),('transport'),('library'),('guidance'),('payroll')) as v(code)
where t.slug = 'demo-dershane'
on conflict (tenant_id, module_code) do nothing;
