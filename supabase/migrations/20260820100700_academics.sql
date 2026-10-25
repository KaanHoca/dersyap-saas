-- =============================================================================
-- DersYap — Eğitim yapısı: branş, program, grup, derslik, kayıt
-- =============================================================================
-- Hiyerarşi:
--   subject (Matematik / Gitar / B Sınıfı Ehliyet)
--     └── course (TYT Matematik Kampı / Başlangıç Gitar / B Sınıfı Programı)
--           └── class_group (2026 Güz - A Şubesi)  ← öğrenci buraya kaydolur
--                 └── session (12 Eylül Cuma 18:00 dersi)
--
-- Bu ayrım, aynı programın farklı dönemlerde ve şubelerde tekrar açılmasını
-- sağlıyor. Program bir kez tanımlanır, grup her dönem yeniden oluşturulur.
-- =============================================================================

-- Zaman aralığı çakışması kontrolü için gerekli: bir gist indeksinde hem uuid
-- eşitliği hem zaman aralığı kesişimi aynı anda kullanılabilsin diye.
create extension if not exists btree_gist with schema extensions;

-- -----------------------------------------------------------------------------
-- Branşlar
-- -----------------------------------------------------------------------------
create table public.subjects (
  id          uuid primary key default public.uuid_generate_v7(),
  tenant_id   uuid not null references public.tenants(id) on delete cascade,
  name        text not null,
  code        text,
  -- Takvimde dersleri renkle ayırmak için.
  color       text,
  sort_order  integer not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),

  constraint subjects_name_unique unique (tenant_id, name),
  constraint subjects_color_format check (color is null or color ~ '^#[0-9a-fA-F]{6}$')
);

create index subjects_tenant_idx on public.subjects (tenant_id) where is_active;

-- -----------------------------------------------------------------------------
-- Kurs programları
-- -----------------------------------------------------------------------------
create table public.courses (
  id             uuid primary key default public.uuid_generate_v7(),
  tenant_id      uuid not null references public.tenants(id) on delete cascade,
  subject_id     uuid references public.subjects(id) on delete set null,

  name           text not null,
  code           text,
  description    text,
  level          text,

  -- Planlama için: program kaç hafta sürer, toplam kaç ders içerir.
  duration_weeks integer,
  total_sessions integer,
  -- Bir dersin standart süresi; ders oturumu oluştururken varsayılan olur.
  session_minutes integer not null default 60,

  -- Varsayılan ücret. Sözleşme oluşturulurken öneri olarak gelir, finans
  -- modülünde indirim ve taksitlendirme ayrıca yapılır.
  default_fee    numeric(12,2),

  is_active      boolean not null default true,
  custom_fields  jsonb not null default '{}'::jsonb,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),

  constraint courses_code_unique unique (tenant_id, code),
  constraint courses_session_minutes_positive check (session_minutes between 5 and 600),
  constraint courses_fee_non_negative check (default_fee is null or default_fee >= 0)
);

create index courses_tenant_idx on public.courses (tenant_id) where is_active;
create index courses_subject_idx on public.courses (subject_id);

-- -----------------------------------------------------------------------------
-- Derslikler
-- -----------------------------------------------------------------------------
create table public.classrooms (
  id          uuid primary key default public.uuid_generate_v7(),
  tenant_id   uuid not null references public.tenants(id) on delete cascade,
  branch_id   uuid references public.branches(id) on delete cascade,
  name        text not null,
  capacity    integer,
  -- Projeksiyon, piyano, ayna gibi donanım bilgisi; ders yerleştirmede kullanılır.
  equipment   jsonb not null default '[]'::jsonb,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),

  constraint classrooms_name_unique unique (tenant_id, branch_id, name),
  constraint classrooms_capacity_positive check (capacity is null or capacity > 0)
);

create index classrooms_tenant_idx on public.classrooms (tenant_id) where is_active;
create index classrooms_branch_idx on public.classrooms (branch_id);

-- -----------------------------------------------------------------------------
-- Sınıf / gruplar
-- -----------------------------------------------------------------------------
create table public.class_groups (
  id                uuid primary key default public.uuid_generate_v7(),
  tenant_id         uuid not null references public.tenants(id) on delete cascade,
  branch_id         uuid references public.branches(id) on delete set null,
  course_id         uuid not null references public.courses(id) on delete restrict,

  name              text not null,
  code              text,
  -- Varsayılan öğretmen ve derslik: ders oturumları bunlarla üretilir, tek tek
  -- değiştirilebilir.
  primary_teacher_id uuid references public.staff(id) on delete set null,
  classroom_id      uuid references public.classrooms(id) on delete set null,

  start_date        date,
  end_date          date,
  capacity          integer,
  status            text not null default 'planned',

  notes             text,
  custom_fields     jsonb not null default '{}'::jsonb,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  deleted_at        timestamptz,

  constraint class_groups_code_unique unique (tenant_id, code),
  constraint class_groups_status_valid check (status in ('planned', 'active', 'completed', 'cancelled')),
  constraint class_groups_capacity_positive check (capacity is null or capacity > 0),
  constraint class_groups_dates_ordered check (end_date is null or start_date is null or end_date >= start_date)
);

create index class_groups_tenant_status_idx on public.class_groups (tenant_id, status)
  where deleted_at is null;
create index class_groups_course_idx on public.class_groups (course_id);
create index class_groups_teacher_idx on public.class_groups (primary_teacher_id);
create index class_groups_branch_idx on public.class_groups (branch_id);
create index class_groups_classroom_idx on public.class_groups (classroom_id);

-- Bir grupta birden fazla öğretmen görev alabilir (ana öğretmen + yardımcı).
create table public.class_group_teachers (
  class_group_id uuid not null references public.class_groups(id) on delete cascade,
  staff_id       uuid not null references public.staff(id) on delete cascade,
  tenant_id      uuid not null references public.tenants(id) on delete cascade,
  role           text not null default 'teacher',
  created_at     timestamptz not null default now(),

  primary key (class_group_id, staff_id),
  constraint class_group_teachers_role_valid check (role in ('teacher', 'assistant', 'substitute'))
);

create index class_group_teachers_staff_idx on public.class_group_teachers (staff_id);
create index class_group_teachers_tenant_idx on public.class_group_teachers (tenant_id);

-- -----------------------------------------------------------------------------
-- Kayıtlar (öğrenci ↔ grup)
-- -----------------------------------------------------------------------------
create table public.enrollments (
  id             uuid primary key default public.uuid_generate_v7(),
  tenant_id      uuid not null references public.tenants(id) on delete cascade,
  student_id     uuid not null references public.students(id) on delete cascade,
  class_group_id uuid not null references public.class_groups(id) on delete cascade,

  status         text not null default 'active',
  enrolled_at    date not null default current_date,
  left_at        date,
  leave_reason   text,
  notes          text,

  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  created_by     uuid references auth.users(id) on delete set null,

  constraint enrollments_status_valid check (status in ('active', 'completed', 'left', 'frozen')),
  constraint enrollments_dates_ordered check (left_at is null or left_at >= enrolled_at)
);

-- Bir öğrenci aynı gruba aynı anda iki kez aktif kayıtlı olamaz. Ayrıldıktan
-- sonra tekrar kaydolabilmesi gerektiği için kısıt yalnızca aktif kayıtlara
-- uygulanıyor.
create unique index enrollments_active_unique
  on public.enrollments (student_id, class_group_id)
  where status = 'active';

create index enrollments_class_group_idx on public.enrollments (class_group_id)
  where status = 'active';
create index enrollments_student_idx on public.enrollments (student_id);
create index enrollments_tenant_idx on public.enrollments (tenant_id);

comment on table public.enrollments is
  'Öğrencinin bir sınıf/gruba kaydı. Mali sözleşme ayrı tutulur; kayıt eğitim, sözleşme para tarafıdır.';

-- -----------------------------------------------------------------------------
-- updated_at tetikleyicileri
-- -----------------------------------------------------------------------------
create trigger subjects_set_updated_at before update on public.subjects
  for each row execute function private.set_updated_at();
create trigger courses_set_updated_at before update on public.courses
  for each row execute function private.set_updated_at();
create trigger classrooms_set_updated_at before update on public.classrooms
  for each row execute function private.set_updated_at();
create trigger class_groups_set_updated_at before update on public.class_groups
  for each row execute function private.set_updated_at();
create trigger enrollments_set_updated_at before update on public.enrollments
  for each row execute function private.set_updated_at();
