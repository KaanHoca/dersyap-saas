-- =============================================================================
-- DersYap — Çekirdek çok kiracılı model
-- =============================================================================
-- Tasarım ilkeleri:
--   1. Her iş tablosu tenant_id taşır. İzolasyon RLS ile veritabanı seviyesinde
--      uygulanır, uygulama katmanındaki filtrelere güvenilmez.
--   2. Roller sabit bir enum değil, kiracı bazında tanımlanabilen kayıtlardır.
--      Bir dershanede "müdür yardımcısı", müzik atölyesinde "atölye sorumlusu"
--      olabilir; ikisi de aynı izin kümesini farklı isimle kullanır.
--   3. Modüller kiracı bazında açılır. Sürücü kursu direksiyon takibi kullanır,
--      dil kursu seviye sınavı kullanır; ikisi de aynı çekirdeğe oturur.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Kurum tipi kataloğu
-- -----------------------------------------------------------------------------
-- Yeni bir sektöre açılmak, bu tabloya bir satır eklemekten ibaret olmalı.
-- terminology alanı arayüzdeki sözcükleri kiracıya göre değiştirir: bir
-- dershanede "sınıf", müzik atölyesinde "grup", özel derste "öğrenci" denir.
create table public.tenant_types (
  code            text primary key,
  name            text not null,
  description     text,
  -- Bu tip seçildiğinde varsayılan olarak açılacak modüller.
  default_modules text[] not null default '{}',
  -- Arayüz sözcükleri: {"class_group": "Sınıf", "session": "Ders"} gibi.
  terminology     jsonb not null default '{}'::jsonb,
  icon            text,
  sort_order      integer not null default 0,
  is_active       boolean not null default true,
  created_at      timestamptz not null default now()
);

comment on table public.tenant_types is
  'Kurum tipleri kataloğu. Yeni sektör desteği buraya satır eklenerek gelir.';

-- -----------------------------------------------------------------------------
-- Modül kataloğu
-- -----------------------------------------------------------------------------
create table public.modules (
  code           text primary key,
  name           text not null,
  description    text,
  category       text not null default 'general',
  -- Çekirdek modüller kapatılamaz (öğrenci kaydı olmadan platform anlamsız).
  is_core        boolean not null default false,
  -- Bağımlı olduğu modüller: yoklama, takvim olmadan çalışmaz.
  depends_on     text[] not null default '{}',
  icon           text,
  base_route     text,
  sort_order     integer not null default 0,
  is_active      boolean not null default true,
  created_at     timestamptz not null default now()
);

comment on table public.modules is
  'Platform modül kataloğu. Kod tarafındaki modül kaydıyla eşleşir.';

-- -----------------------------------------------------------------------------
-- İzin kataloğu
-- -----------------------------------------------------------------------------
-- İzin kodları "modul.kaynak.eylem" biçiminde: "students.student.create".
create table public.permissions (
  code         text primary key,
  module_code  text not null references public.modules(code) on delete cascade,
  name         text not null,
  description  text,
  sort_order   integer not null default 0,
  created_at   timestamptz not null default now(),

  constraint permissions_code_format check (code ~ '^[a-z0-9_]+\.[a-z0-9_]+\.[a-z0-9_]+$')
);

create index permissions_module_code_idx on public.permissions (module_code);

comment on table public.permissions is
  'İzin kataloğu. Kod biçimi: modul.kaynak.eylem (ör. finance.payment.create).';

-- -----------------------------------------------------------------------------
-- Kiracılar (kurumlar)
-- -----------------------------------------------------------------------------
create table public.tenants (
  id             uuid primary key default public.uuid_generate_v7(),
  -- Alt alan adı ve URL için: dersyap.com/k/atlas-egitim
  slug           text not null unique,
  name           text not null,
  legal_name     text,
  tenant_type    text not null references public.tenant_types(code),

  -- İletişim ve kimlik
  email          text,
  phone          text,
  website        text,
  logo_url       text,

  -- Fatura bilgileri (Türkiye)
  tax_office     text,
  tax_number     text,
  address        text,
  city           text,
  district       text,
  postal_code    text,

  -- Yerelleştirme: varsayılanlar Türkiye, ama kiracı bazında değiştirilebilir.
  timezone       text not null default 'Europe/Istanbul',
  locale         text not null default 'tr-TR',
  currency       text not null default 'TRY',

  -- Abonelik durumu
  status         text not null default 'trial',
  trial_ends_at  timestamptz,

  -- Kiracıya özel ayarlar: çalışma saatleri, hafta başlangıcı, bildirim tercihleri
  settings       jsonb not null default '{}'::jsonb,

  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  -- Kurum silindiğinde veri hemen yok edilmez; yasal saklama ve geri alma için
  -- işaretlenir, kalıcı silme ayrı bir süreçle yapılır.
  deleted_at     timestamptz,

  constraint tenants_slug_format check (slug ~ '^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$'),
  constraint tenants_status_valid check (status in ('trial', 'active', 'past_due', 'suspended', 'cancelled')),
  constraint tenants_currency_valid check (currency ~ '^[A-Z]{3}$')
);

create index tenants_tenant_type_idx on public.tenants (tenant_type);
create index tenants_status_idx on public.tenants (status) where deleted_at is null;

comment on table public.tenants is
  'Platformu kullanan kurumlar. Her iş kaydı bir kiracıya aittir.';

-- -----------------------------------------------------------------------------
-- Kiracı modül aktivasyonu
-- -----------------------------------------------------------------------------
create table public.tenant_modules (
  tenant_id    uuid not null references public.tenants(id) on delete cascade,
  module_code  text not null references public.modules(code) on delete cascade,
  is_enabled   boolean not null default true,
  -- Modüle özel ayarlar: yoklama modülünde "geç kalma toleransı: 10 dk" gibi.
  settings     jsonb not null default '{}'::jsonb,
  enabled_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),

  primary key (tenant_id, module_code)
);

-- Birincil anahtar tenant_id ile başladığı için kiracı bazlı sorgular indeksli.
-- Ters yön (bir modülü kullanan kiracılar) için ayrıca indeks gerekiyor.
create index tenant_modules_module_code_idx on public.tenant_modules (module_code);

comment on table public.tenant_modules is
  'Hangi kiracıda hangi modülün açık olduğu. Menü ve rota erişimi buradan beslenir.';

-- -----------------------------------------------------------------------------
-- Şubeler
-- -----------------------------------------------------------------------------
create table public.branches (
  id          uuid primary key default public.uuid_generate_v7(),
  tenant_id   uuid not null references public.tenants(id) on delete cascade,
  name        text not null,
  code        text,
  address     text,
  city        text,
  district    text,
  phone       text,
  -- Şube kendi çalışma saatlerini geçersiz kılabilir.
  settings    jsonb not null default '{}'::jsonb,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz,

  constraint branches_code_unique unique (tenant_id, code)
);

create index branches_tenant_id_idx on public.branches (tenant_id) where deleted_at is null;

comment on table public.branches is
  'Çok şubeli kurumlar için şube kayıtları. Tek şubeli kurumlarda da bir varsayılan şube oluşturulur.';

-- -----------------------------------------------------------------------------
-- Kullanıcı profilleri
-- -----------------------------------------------------------------------------
-- auth.users tablosu Supabase'in yönetiminde; uygulama verisi buraya yazılır.
create table public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  first_name   text not null default '',
  last_name    text not null default '',
  -- Arama ve listeleme için tek alan; ayrı ayrı birleştirmek yerine üretilir.
  full_name    text generated always as (
                 trim(both ' ' from coalesce(first_name, '') || ' ' || coalesce(last_name, ''))
               ) stored,
  email        text,
  phone        text,
  avatar_url   text,
  locale       text not null default 'tr-TR',
  timezone     text not null default 'Europe/Istanbul',
  -- Kullanıcının en son kullandığı kiracı; girişte oraya yönlendirilir.
  last_tenant_id uuid references public.tenants(id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index profiles_last_tenant_id_idx on public.profiles (last_tenant_id);
create index profiles_full_name_search_idx on public.profiles
  using gin (public.normalize_search_text(full_name) extensions.gin_trgm_ops);

comment on table public.profiles is
  'auth.users kaydının uygulama tarafındaki karşılığı. Kişi bilgileri burada tutulur.';

-- -----------------------------------------------------------------------------
-- Roller
-- -----------------------------------------------------------------------------
-- tenant_id null ise sistem şablonu roldür: yeni kiracı açıldığında kopyalanır.
create table public.roles (
  id           uuid primary key default public.uuid_generate_v7(),
  tenant_id    uuid references public.tenants(id) on delete cascade,
  code         text not null,
  name         text not null,
  description  text,
  -- Sistem rolleri kiracı tarafından silinemez, izinleri kısıtlı değiştirilebilir.
  is_system    boolean not null default false,
  -- Kurum sahibi rolü: izin listesine bakılmaksızın her şeye yetkilidir.
  -- Aksi halde her yeni izin eklendiğinde tüm sahip rollerini güncellemek
  -- gerekirdi ve bir modül eklendiğinde kurum sahibi kendi verisini göremezdi.
  grants_all   boolean not null default false,
  sort_order   integer not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),

  constraint roles_code_format check (code ~ '^[a-z0-9_]{2,40}$')
);

-- nulls not distinct: sistem şablonu rollerde tenant_id null olduğu için,
-- standart unique kısıtı aynı kodu birden çok kez kabul ederdi.
create unique index roles_tenant_code_key on public.roles (tenant_id, code) nulls not distinct;
create index roles_tenant_id_idx on public.roles (tenant_id);

comment on table public.roles is
  'Roller. tenant_id null olanlar yeni kiracıya kopyalanan sistem şablonlarıdır.';

-- -----------------------------------------------------------------------------
-- Rol izinleri
-- -----------------------------------------------------------------------------
create table public.role_permissions (
  role_id          uuid not null references public.roles(id) on delete cascade,
  permission_code  text not null references public.permissions(code) on delete cascade,
  created_at       timestamptz not null default now(),

  primary key (role_id, permission_code)
);

create index role_permissions_permission_code_idx on public.role_permissions (permission_code);

-- -----------------------------------------------------------------------------
-- Üyelikler: kullanıcı ↔ kiracı bağı
-- -----------------------------------------------------------------------------
create table public.memberships (
  id          uuid primary key default public.uuid_generate_v7(),
  tenant_id   uuid not null references public.tenants(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  -- Kullanıcı belirli bir şubeye bağlıysa; null ise tüm şubelere erişebilir.
  branch_id   uuid references public.branches(id) on delete set null,
  -- Personel mi, veli mi, öğrenci mi? Veli ve öğrenci portal hesapları da
  -- aynı auth sistemini kullanır ama kurumun genel verisine erişemez.
  -- Bu ayrım RLS'in temelidir: current_tenant_ids() yalnızca 'staff'
  -- üyeliklerini döndürür, portal erişimi ayrı ve dar politikalarla verilir.
  member_type text not null default 'staff',
  title       text,
  status      text not null default 'active',
  joined_at   timestamptz not null default now(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),

  constraint memberships_unique unique (tenant_id, user_id),
  constraint memberships_status_valid check (status in ('active', 'suspended', 'left')),
  constraint memberships_member_type_valid check (member_type in ('staff', 'guardian', 'student'))
);

create index memberships_user_id_idx on public.memberships (user_id) where status = 'active';
create index memberships_tenant_staff_idx on public.memberships (tenant_id)
  where member_type = 'staff' and status = 'active';
create index memberships_tenant_id_idx on public.memberships (tenant_id);
create index memberships_branch_id_idx on public.memberships (branch_id);

comment on table public.memberships is
  'Bir kullanıcının bir kurumdaki üyeliği. Kiracı izolasyonunun dayandığı tablo.';

-- -----------------------------------------------------------------------------
-- Üyelik rolleri
-- -----------------------------------------------------------------------------
-- Bir kişi aynı kurumda hem öğretmen hem muhasebe sorumlusu olabilir; bu yüzden
-- üyelik başına tek rol değil, rol kümesi tutuluyor.
create table public.membership_roles (
  membership_id  uuid not null references public.memberships(id) on delete cascade,
  role_id        uuid not null references public.roles(id) on delete cascade,
  created_at     timestamptz not null default now(),

  primary key (membership_id, role_id)
);

create index membership_roles_role_id_idx on public.membership_roles (role_id);

-- -----------------------------------------------------------------------------
-- Davetler
-- -----------------------------------------------------------------------------
create table public.invitations (
  id           uuid primary key default public.uuid_generate_v7(),
  tenant_id    uuid not null references public.tenants(id) on delete cascade,
  email        text not null,
  role_ids     uuid[] not null default '{}',
  branch_id    uuid references public.branches(id) on delete set null,
  invited_by   uuid references auth.users(id) on delete set null,
  -- Ham token yalnızca e-postada gider; veritabanında karması saklanır ki
  -- veritabanı okuma yetkisi olan biri davetleri kabul edemesin.
  token_hash   text not null unique,
  expires_at   timestamptz not null,
  accepted_at  timestamptz,
  accepted_by  uuid references auth.users(id) on delete set null,
  revoked_at   timestamptz,
  created_at   timestamptz not null default now(),

  constraint invitations_email_format check (position('@' in email) > 1)
);

create index invitations_tenant_id_idx on public.invitations (tenant_id);
create index invitations_email_idx on public.invitations (lower(email));
create index invitations_pending_idx on public.invitations (expires_at)
  where accepted_at is null and revoked_at is null;

-- -----------------------------------------------------------------------------
-- Denetim kaydı
-- -----------------------------------------------------------------------------
-- Tahsilat silindiğinde veya not değiştirildiğinde "kim yaptı" sorusunun cevabı
-- kurumsal müşteride pazarlık konusu değil.
create table public.audit_logs (
  id            uuid primary key default public.uuid_generate_v7(),
  tenant_id     uuid references public.tenants(id) on delete cascade,
  actor_user_id uuid references auth.users(id) on delete set null,
  action        text not null,
  entity_type   text not null,
  entity_id     uuid,
  changes       jsonb,
  ip_address    inet,
  user_agent    text,
  created_at    timestamptz not null default now()
);

create index audit_logs_tenant_created_idx on public.audit_logs (tenant_id, created_at desc);
create index audit_logs_entity_idx on public.audit_logs (entity_type, entity_id);

comment on table public.audit_logs is
  'Denetim kaydı. Kritik işlemlerde kim, ne zaman, neyi değiştirdi.';

-- -----------------------------------------------------------------------------
-- updated_at tetikleyicileri
-- -----------------------------------------------------------------------------
create trigger tenants_set_updated_at before update on public.tenants
  for each row execute function private.set_updated_at();
create trigger tenant_modules_set_updated_at before update on public.tenant_modules
  for each row execute function private.set_updated_at();
create trigger branches_set_updated_at before update on public.branches
  for each row execute function private.set_updated_at();
create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();
create trigger roles_set_updated_at before update on public.roles
  for each row execute function private.set_updated_at();
create trigger memberships_set_updated_at before update on public.memberships
  for each row execute function private.set_updated_at();
