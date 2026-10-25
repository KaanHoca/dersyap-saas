-- =============================================================================
-- DersYap — Kişiler: öğrenci, veli, personel
-- =============================================================================
-- Sektör farklılıkları burada custom_fields ile karşılanıyor. Sürücü kursu
-- "ehliyet sınıfı", spor okulu "boy/kilo", müzik kursu "enstrüman seviyesi"
-- tutmak ister. Her sektör için tabloya kolon eklemek yerine, kiracı kendi
-- alanlarını tanımlar ve veri jsonb içinde saklanır.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Kiracıya özel alan tanımları
-- -----------------------------------------------------------------------------
create table public.custom_field_definitions (
  id           uuid primary key default public.uuid_generate_v7(),
  tenant_id    uuid not null references public.tenants(id) on delete cascade,
  -- Hangi kayıt tipine ait: student, guardian, staff, class_group ...
  entity_type  text not null,
  -- custom_fields jsonb içindeki anahtar.
  field_key    text not null,
  label        text not null,
  field_type   text not null default 'text',
  -- select/multiselect için seçenekler: ["A1","A2","B"]
  options      jsonb not null default '[]'::jsonb,
  help_text    text,
  is_required  boolean not null default false,
  sort_order   integer not null default 0,
  is_active    boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),

  constraint custom_fields_unique unique (tenant_id, entity_type, field_key),
  constraint custom_fields_key_format check (field_key ~ '^[a-z][a-z0-9_]{0,40}$'),
  constraint custom_fields_entity_valid check (
    entity_type in ('student', 'guardian', 'staff', 'class_group', 'course')
  ),
  constraint custom_fields_type_valid check (
    field_type in ('text', 'number', 'date', 'boolean', 'select', 'multiselect', 'textarea', 'phone', 'email')
  )
);

create index custom_field_definitions_lookup_idx
  on public.custom_field_definitions (tenant_id, entity_type)
  where is_active;

comment on table public.custom_field_definitions is
  'Kiracının kendi tanımladığı ek alanlar. Sektöre özel bilgiler kolon eklemeden tutulur.';

-- -----------------------------------------------------------------------------
-- Öğrenciler
-- -----------------------------------------------------------------------------
create table public.students (
  id            uuid primary key default public.uuid_generate_v7(),
  tenant_id     uuid not null references public.tenants(id) on delete cascade,
  branch_id     uuid references public.branches(id) on delete set null,

  -- Kurum içi öğrenci numarası. Kurumlar kendi numaralandırmasını kullanır.
  student_no    text,

  first_name    text not null,
  last_name     text not null,
  full_name     text generated always as (
                  trim(both ' ' from coalesce(first_name, '') || ' ' || coalesce(last_name, ''))
                ) stored,

  -- KVKK: kimlik numarası özel nitelikli sayılmasa da hassas kişisel veridir.
  -- Erişimi students.student.read izniyle sınırlı; ekranda varsayılan olarak
  -- maskelenmeli ve dışa aktarımlarda ayrı yetki aranmalıdır.
  national_id   text,
  birth_date    date,
  gender        text,

  email         text,
  phone         text,

  -- Örgün eğitime devam eden öğrenciler için (dershane, etüt merkezi).
  school_name   text,
  grade_level   text,

  address       text,
  city          text,
  district      text,
  photo_url     text,

  status        text not null default 'active',
  enrolled_at   date not null default current_date,
  left_at       date,
  -- Öğrencinin kuruma nereden geldiği: tavsiye, sosyal medya, tabela...
  -- Pazarlama harcamasının geri dönüşünü ölçmenin tek yolu bu alan.
  source        text,
  notes         text,

  -- Öğrenci portalı hesabı. Portal kullanmayan öğrencilerde null kalır.
  portal_user_id uuid references auth.users(id) on delete set null,

  custom_fields jsonb not null default '{}'::jsonb,

  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid references auth.users(id) on delete set null,
  deleted_at    timestamptz,

  constraint students_student_no_unique unique (tenant_id, student_no),
  constraint students_status_valid check (status in ('active', 'passive', 'graduated', 'left', 'prospect')),
  constraint students_gender_valid check (gender is null or gender in ('female', 'male', 'other')),
  -- TC kimlik numarası 11 hanedir; yabancı uyruklu öğrenciler için serbest
  -- bırakılamaz, o yüzden yalnızca biçim kontrolü yapılıyor.
  constraint students_national_id_format check (national_id is null or national_id ~ '^[0-9]{11}$')
);

create index students_tenant_status_idx on public.students (tenant_id, status)
  where deleted_at is null;
create index students_branch_idx on public.students (branch_id);
create index students_portal_user_idx on public.students (portal_user_id);
create index students_name_search_idx on public.students
  using gin (public.normalize_search_text(full_name) extensions.gin_trgm_ops);
create index students_phone_idx on public.students (tenant_id, phone) where phone is not null;
create index students_custom_fields_idx on public.students using gin (custom_fields jsonb_path_ops);

comment on table public.students is
  'Öğrenci kayıtları. Silme işlemi deleted_at ile arşivler; mali geçmiş korunur.';

-- -----------------------------------------------------------------------------
-- Veliler
-- -----------------------------------------------------------------------------
-- Ayrı tablo, çünkü bir veli birden fazla öğrencinin velisi olabilir (kardeşler)
-- ve iletişim/tahsilat muhatabı öğrenci değil velidir.
create table public.guardians (
  id            uuid primary key default public.uuid_generate_v7(),
  tenant_id     uuid not null references public.tenants(id) on delete cascade,

  first_name    text not null,
  last_name     text not null,
  full_name     text generated always as (
                  trim(both ' ' from coalesce(first_name, '') || ' ' || coalesce(last_name, ''))
                ) stored,

  national_id   text,
  phone         text,
  phone_alt     text,
  email         text,
  occupation    text,
  address       text,
  city          text,
  district      text,

  -- Fatura bu bilgilerle kesilir; veli şahıs ise kimlik, şirket ise vergi bilgisi.
  billing_title text,
  tax_office    text,
  tax_number    text,

  portal_user_id uuid references auth.users(id) on delete set null,
  notes         text,
  custom_fields jsonb not null default '{}'::jsonb,

  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  deleted_at    timestamptz,

  constraint guardians_national_id_format check (national_id is null or national_id ~ '^[0-9]{11}$')
);

create index guardians_tenant_idx on public.guardians (tenant_id) where deleted_at is null;
create index guardians_portal_user_idx on public.guardians (portal_user_id);
create index guardians_name_search_idx on public.guardians
  using gin (public.normalize_search_text(full_name) extensions.gin_trgm_ops);
create index guardians_phone_idx on public.guardians (tenant_id, phone) where phone is not null;

-- -----------------------------------------------------------------------------
-- Öğrenci ↔ veli ilişkisi
-- -----------------------------------------------------------------------------
create table public.student_guardians (
  student_id   uuid not null references public.students(id) on delete cascade,
  guardian_id  uuid not null references public.guardians(id) on delete cascade,
  -- Kiracı bazlı sorgular ve RLS için burada da tutuluyor; iki tabloya birden
  -- join yapmadan yetki kontrolü yapılabilsin diye.
  tenant_id    uuid not null references public.tenants(id) on delete cascade,

  relationship text not null default 'parent',
  -- Kurumun ilk arayacağı kişi.
  is_primary   boolean not null default false,
  -- Ücretten sorumlu veli; sözleşme ve fatura bu kişiye bağlanır.
  is_financially_responsible boolean not null default false,
  -- Öğrenciyi kurumdan teslim alabilir mi (küçük yaş gruplarında kritik).
  can_pickup   boolean not null default true,
  -- Veli portalına bu öğrenci için erişebilir mi.
  portal_access boolean not null default true,

  created_at   timestamptz not null default now(),

  primary key (student_id, guardian_id),
  constraint student_guardians_relationship_valid check (
    relationship in ('mother', 'father', 'parent', 'grandparent', 'sibling', 'legal_guardian', 'self', 'other')
  )
);

create index student_guardians_guardian_idx on public.student_guardians (guardian_id);
create index student_guardians_tenant_idx on public.student_guardians (tenant_id);
-- Bir öğrencinin yalnızca bir birincil velisi olabilir.
create unique index student_guardians_one_primary_idx
  on public.student_guardians (student_id) where is_primary;

-- -----------------------------------------------------------------------------
-- Personel (öğretmen ve idari kadro)
-- -----------------------------------------------------------------------------
-- membership_id ayrı tutuluyor: her öğretmenin sisteme giriş yapması gerekmez.
-- Yarı zamanlı bir öğretmen kuruma haftada iki gün gelir, panele hiç girmez ama
-- ders programında ve hakediş hesabında yer alması gerekir.
create table public.staff (
  id             uuid primary key default public.uuid_generate_v7(),
  tenant_id      uuid not null references public.tenants(id) on delete cascade,
  branch_id      uuid references public.branches(id) on delete set null,
  membership_id  uuid references public.memberships(id) on delete set null,

  first_name     text not null,
  last_name      text not null,
  full_name      text generated always as (
                   trim(both ' ' from coalesce(first_name, '') || ' ' || coalesce(last_name, ''))
                 ) stored,

  national_id    text,
  birth_date     date,
  phone          text,
  email          text,
  photo_url      text,

  staff_type     text not null default 'teacher',
  employment_type text not null default 'full_time',
  title          text,

  hire_date      date,
  end_date       date,
  status         text not null default 'active',

  notes          text,
  custom_fields  jsonb not null default '{}'::jsonb,

  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  deleted_at     timestamptz,

  constraint staff_membership_unique unique (membership_id),
  constraint staff_type_valid check (staff_type in ('teacher', 'admin', 'support', 'management')),
  constraint staff_employment_valid check (
    employment_type in ('full_time', 'part_time', 'hourly', 'contract', 'freelance')
  ),
  constraint staff_status_valid check (status in ('active', 'on_leave', 'left')),
  constraint staff_national_id_format check (national_id is null or national_id ~ '^[0-9]{11}$'),
  constraint staff_dates_ordered check (end_date is null or hire_date is null or end_date >= hire_date)
);

create index staff_tenant_status_idx on public.staff (tenant_id, status) where deleted_at is null;
create index staff_branch_idx on public.staff (branch_id);
create index staff_membership_idx on public.staff (membership_id);
create index staff_name_search_idx on public.staff
  using gin (public.normalize_search_text(full_name) extensions.gin_trgm_ops);

comment on table public.staff is
  'Öğretmen ve personel kayıtları. Sisteme giriş yapmayan personel de burada yer alır.';

-- -----------------------------------------------------------------------------
-- Öğrenci belgeleri
-- -----------------------------------------------------------------------------
create table public.student_documents (
  id           uuid primary key default public.uuid_generate_v7(),
  tenant_id    uuid not null references public.tenants(id) on delete cascade,
  student_id   uuid not null references public.students(id) on delete cascade,
  document_type text not null default 'other',
  title        text not null,
  -- Supabase Storage içindeki yol. Dosyanın kendisi veritabanında tutulmaz.
  storage_path text not null,
  file_size    bigint,
  mime_type    text,
  uploaded_by  uuid references auth.users(id) on delete set null,
  created_at   timestamptz not null default now(),
  deleted_at   timestamptz
);

create index student_documents_student_idx on public.student_documents (student_id)
  where deleted_at is null;
create index student_documents_tenant_idx on public.student_documents (tenant_id);

-- -----------------------------------------------------------------------------
-- updated_at tetikleyicileri
-- -----------------------------------------------------------------------------
create trigger custom_field_definitions_set_updated_at before update on public.custom_field_definitions
  for each row execute function private.set_updated_at();
create trigger students_set_updated_at before update on public.students
  for each row execute function private.set_updated_at();
create trigger guardians_set_updated_at before update on public.guardians
  for each row execute function private.set_updated_at();
create trigger staff_set_updated_at before update on public.staff
  for each row execute function private.set_updated_at();
